"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { albumPhotos, albums, photos } from "@/db/schema";
import { aiEnabled, analyzePhoto } from "@/lib/ai";
import { checkPassword, createSessionToken, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/auth";
import { listPhotos, type Cursor, type PhotoFilter } from "@/lib/queries";
import { requireAuth } from "@/lib/session";
import { deleteStored } from "@/lib/storage";

const uuid = z.uuid();
const uuids = z.array(z.uuid()).min(1).max(500);

function refreshAll() {
  revalidatePath("/", "layout");
}

// ---------- Auth ----------

export async function login(_: unknown, formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");
  if (!checkPassword(password)) return { error: "Wrong password" };
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

// ---------- Photos ----------

export async function loadMorePhotos(filter: PhotoFilter, cursor: Cursor) {
  await requireAuth();
  return listPhotos(filter, cursor);
}

const NewPhotoInput = z.object({
  url: z.string().min(1),
  pathname: z.string().min(1),
  filename: z.string().max(500),
  mimeType: z.string(),
  size: z.number().int().nonnegative(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  blurDataUrl: z.string().max(4000).nullable(),
  dominantColor: z.string().max(20).nullable(),
  takenAt: z.string().nullable(),
  cameraMake: z.string().max(200).nullable(),
  cameraModel: z.string().max(200).nullable(),
  lens: z.string().max(200).nullable(),
  focalLength: z.number().nullable(),
  aperture: z.number().nullable(),
  exposureTime: z.number().nullable(),
  iso: z.number().int().nullable(),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  albumId: z.uuid().nullable().optional(),
});
export type NewPhotoInput = z.infer<typeof NewPhotoInput>;

/** Called by the browser after the file itself has been uploaded to storage. */
export async function createPhoto(input: NewPhotoInput) {
  await requireAuth();
  const { albumId, takenAt, ...data } = NewPhotoInput.parse(input);
  const ai = aiEnabled();
  const [photo] = await db
    .insert(photos)
    .values({
      ...data,
      takenAt: takenAt && !Number.isNaN(Date.parse(takenAt)) ? new Date(takenAt) : null,
      aiStatus: ai ? "pending" : "none",
    })
    .returning();
  if (albumId) await db.insert(albumPhotos).values({ albumId, photoId: photo.id }).onConflictDoNothing();

  // Caption + tag in the background after the response is sent.
  if (ai) after(() => runAnalysis(photo.id));
  refreshAll();
  return { id: photo.id };
}

async function runAnalysis(id: string) {
  const [photo] = await db.select().from(photos).where(eq(photos.id, id));
  if (!photo) return;
  try {
    const { caption, tags } = await analyzePhoto(photo);
    await db
      .update(photos)
      .set({
        caption: photo.caption || caption,
        tags: [...new Set([...photo.tags, ...tags])],
        aiStatus: "done",
      })
      .where(eq(photos.id, id));
  } catch (err) {
    console.error(`AI analysis failed for ${id}:`, err);
    await db.update(photos).set({ aiStatus: "error" }).where(eq(photos.id, id));
  }
}

export async function reanalyzePhoto(id: string) {
  await requireAuth();
  if (!aiEnabled()) throw new Error("Set ANTHROPIC_API_KEY to enable AI tagging");
  uuid.parse(id);
  await db.update(photos).set({ aiStatus: "pending", caption: null }).where(eq(photos.id, id));
  await runAnalysis(id);
  refreshAll();
}

export async function updatePhoto(id: string, data: { caption?: string | null; tags?: string[] }) {
  await requireAuth();
  uuid.parse(id);
  const patch = z
    .object({
      caption: z.string().max(1000).nullable().optional(),
      tags: z.array(z.string().max(60)).max(50).optional(),
    })
    .parse(data);
  if (patch.tags) patch.tags = [...new Set(patch.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))];
  await db.update(photos).set(patch).where(eq(photos.id, id));
  refreshAll();
}

export async function setFavorite(ids: string[], favorite: boolean) {
  await requireAuth();
  await db
    .update(photos)
    .set({ favorite })
    .where(inArray(photos.id, uuids.parse(ids)));
  refreshAll();
}

export async function deletePhotos(ids: string[]) {
  await requireAuth();
  const rows = await db
    .delete(photos)
    .where(inArray(photos.id, uuids.parse(ids)))
    .returning({ url: photos.url, pathname: photos.pathname });
  await Promise.allSettled(rows.map((r) => deleteStored(r.url, r.pathname)));
  refreshAll();
}

// ---------- Albums ----------

export async function createAlbum(title: string, photoIds: string[] = []) {
  await requireAuth();
  const t = z.string().trim().min(1).max(200).parse(title);
  const [album] = await db.insert(albums).values({ title: t }).returning();
  if (photoIds.length) await addToAlbum(album.id, photoIds);
  refreshAll();
  return { id: album.id };
}

export async function updateAlbum(id: string, data: { title?: string; description?: string | null }) {
  await requireAuth();
  uuid.parse(id);
  const patch = z
    .object({
      title: z.string().trim().min(1).max(200).optional(),
      description: z.string().max(2000).nullable().optional(),
    })
    .parse(data);
  await db.update(albums).set(patch).where(eq(albums.id, id));
  refreshAll();
}

export async function deleteAlbum(id: string) {
  await requireAuth();
  await db.delete(albums).where(eq(albums.id, uuid.parse(id)));
  refreshAll();
  redirect("/albums");
}

export async function addToAlbum(albumId: string, photoIds: string[]) {
  await requireAuth();
  uuid.parse(albumId);
  await db
    .insert(albumPhotos)
    .values(uuids.parse(photoIds).map((photoId) => ({ albumId, photoId })))
    .onConflictDoNothing();
  refreshAll();
}

export async function removeFromAlbum(albumId: string, photoIds: string[]) {
  await requireAuth();
  await db
    .delete(albumPhotos)
    .where(and(eq(albumPhotos.albumId, uuid.parse(albumId)), inArray(albumPhotos.photoId, uuids.parse(photoIds))));
  refreshAll();
}

export async function setAlbumCover(albumId: string, photoId: string) {
  await requireAuth();
  await db
    .update(albums)
    .set({ coverPhotoId: uuid.parse(photoId) })
    .where(eq(albums.id, uuid.parse(albumId)));
  refreshAll();
}

/** Toggle a public, read-only share link for an album. */
export async function setAlbumSharing(albumId: string, shared: boolean) {
  await requireAuth();
  const slug = shared ? crypto.randomUUID().replace(/-/g, "").slice(0, 16) : null;
  await db
    .update(albums)
    .set({ shareSlug: slug })
    .where(eq(albums.id, uuid.parse(albumId)));
  refreshAll();
  return { slug };
}
