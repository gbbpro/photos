import "server-only";
import { del } from "@vercel/blob";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** "blob" on Vercel (BLOB_READ_WRITE_TOKEN set), otherwise uploads go to ./.data/uploads for local dev. */
export function storageMode(): "blob" | "local" {
  return process.env.BLOB_READ_WRITE_TOKEN ? "blob" : "local";
}

export const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");

export function localPath(name: string) {
  const safe = path.basename(name);
  return path.join(LOCAL_DIR, safe);
}

export async function saveLocal(name: string, data: Buffer) {
  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(localPath(name), data);
}

export async function readLocal(name: string) {
  return readFile(localPath(name));
}

export async function deleteStored(url: string, pathname: string) {
  if (url.startsWith("/api/files/")) {
    await unlink(localPath(pathname)).catch(() => {});
  } else {
    await del(url);
  }
}
