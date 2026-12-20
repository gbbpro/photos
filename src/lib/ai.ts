import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { readLocal } from "./storage";
import type { Photo } from "@/db/schema";

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const PhotoAnalysis = z.object({
  caption: z.string().describe("One natural sentence describing the photo, max ~20 words."),
  tags: z
    .array(z.string())
    .describe("5-12 lowercase search keywords: subjects, setting, activity, mood, colors, season."),
});

export type PhotoAnalysis = z.infer<typeof PhotoAnalysis>;

const SYSTEM = `You write captions and search tags for a personal photo library.
The caption is shown under the photo and used as alt text, so describe what is visible plainly and specifically.
Tags are used for search: prefer concrete single words or short phrases (e.g. "beach", "golden retriever", "sunset", "birthday cake").
Do not guess people's names or identities.`;

const MAX_BASE64_BYTES = 5 * 1024 * 1024;

async function imageSource(photo: Photo): Promise<Anthropic.Beta.BetaImageBlockParam["source"]> {
  if (photo.url.startsWith("http")) return { type: "url", url: photo.url };
  // Local dev storage: the API can't reach localhost, so send the bytes.
  const data = await readLocal(photo.pathname);
  if (data.length > MAX_BASE64_BYTES) throw new Error("Image too large to analyze from local storage");
  return {
    type: "base64",
    media_type: photo.mimeType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
    data: data.toString("base64"),
  };
}

export async function analyzePhoto(photo: Photo): Promise<PhotoAnalysis> {
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 2048,
    // Simple visual description task: low effort keeps it fast and cheap.
    output_config: { effort: "low", format: betaZodOutputFormat(PhotoAnalysis) },
    // If a safety classifier declines, retry on a fallback model server-side.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: await imageSource(photo) },
          { type: "text", text: "Write the caption and tags for this photo." },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") throw new Error("The model declined to describe this photo");
  if (!response.parsed_output) throw new Error(`No structured output (stop_reason: ${response.stop_reason})`);

  const { caption, tags } = response.parsed_output;
  return {
    caption: caption.trim(),
    tags: [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 15),
  };
}
