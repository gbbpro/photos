import { readLocal, storageMode } from "@/lib/storage";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
};

/** Serves locally stored uploads (dev only — production uses Vercel Blob URLs). */
export async function GET(_req: Request, ctx: RouteContext<"/api/files/[name]">) {
  if (storageMode() !== "local") return new Response("Not found", { status: 404 });
  const { name } = await ctx.params;
  try {
    const data = await readLocal(name);
    const ext = name.split(".").pop()?.toLowerCase() ?? "";
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
