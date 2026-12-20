import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireAuth } from "@/lib/session";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, saveLocal, storageMode } from "@/lib/storage";

/**
 * Blob mode: issues short-lived client tokens so browsers upload straight to Vercel Blob
 * (no 4.5 MB serverless body limit). Local mode: accepts multipart form data and writes to disk.
 */
export async function POST(request: Request) {
  try {
    await requireAuth();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (storageMode() === "local") {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
    if (!ALLOWED_TYPES.includes(file.type))
      return NextResponse.json({ error: `Unsupported type ${file.type}` }, { status: 415 });
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const name = `${randomUUID()}.${ext}`;
    await saveLocal(name, Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ url: `/api/files/${name}`, pathname: name });
  }

  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ALLOWED_TYPES,
        maximumSizeInBytes: MAX_UPLOAD_BYTES,
        addRandomSuffix: true,
        cacheControlMaxAge: 60 * 60 * 24 * 365,
      }),
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
