import "server-only";
import { and, desc, eq, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { albumPhotos, albums, photos, type Photo } from "@/db/schema";

export const PAGE_SIZE = 60;

/** Sort key: date taken, falling back to upload date. */
const sortDate = sql<Date>`coalesce(${photos.takenAt}, ${photos.uploadedAt})`;

/** Timestamp parameter (postgres.js can't serialize Date objects inside raw SQL expressions). */
const ts = (d: Date | string) => sql`${new Date(d).toISOString()}::timestamptz`;

export type PhotoFilter = { q?: string; favorites?: boolean; albumId?: string; tag?: string };
export type Cursor = { date: string; id: string } | null;

export type GridPhoto = Pick<
  Photo,
  "id" | "url" | "width" | "height" | "blurDataUrl" | "dominantColor" | "caption" | "favorite" | "filename"
> & { date: string };

function filterWhere(f: PhotoFilter): SQL | undefined {
  const parts: (SQL | undefined)[] = [];
  if (f.favorites) parts.push(eq(photos.favorite, true));
  if (f.tag) parts.push(sql`${f.tag.toLowerCase()} = any(${photos.tags})`);
  if (f.albumId)
    parts.push(
      inArray(
        photos.id,
        db.select({ id: albumPhotos.photoId }).from(albumPhotos).where(eq(albumPhotos.albumId, f.albumId)),
      ),
    );
  const q = f.q?.trim();
  if (q) {
    for (const term of q.split(/\s+/).slice(0, 6)) {
      const like = `%${term}%`;
      parts.push(
        or(
          ilike(photos.caption, like),
          ilike(photos.filename, like),
          ilike(photos.cameraModel, like),
          ilike(photos.lens, like),
          sql`exists (select 1 from unnest(${photos.tags}) t where t ilike ${like})`,
        ),
      );
    }
  }
  return and(...parts);
}

export async function listPhotos(
  filter: PhotoFilter,
  cursor: Cursor = null,
): Promise<{
  photos: GridPhoto[];
  nextCursor: Cursor;
}> {
  const where = and(
    filterWhere(filter),
    cursor
      ? or(lt(sortDate, ts(cursor.date)), and(eq(sortDate, ts(cursor.date)), lt(photos.id, cursor.id)))
      : undefined,
  );

  const rows = await db
    .select({
      id: photos.id,
      url: photos.url,
      width: photos.width,
      height: photos.height,
      blurDataUrl: photos.blurDataUrl,
      dominantColor: photos.dominantColor,
      caption: photos.caption,
      favorite: photos.favorite,
      filename: photos.filename,
      date: sortDate,
    })
    .from(photos)
    .where(where)
    .orderBy(desc(sortDate), desc(photos.id))
    .limit(PAGE_SIZE + 1);

  const page = rows.slice(0, PAGE_SIZE).map((r) => ({ ...r, date: new Date(r.date).toISOString() }));
  const last = page.at(-1);
  return {
    photos: page,
    nextCursor: rows.length > PAGE_SIZE && last ? { date: last.date, id: last.id } : null,
  };
}

export async function getPhoto(id: string) {
  if (!isUuid(id)) return null;
  const [photo] = await db.select().from(photos).where(eq(photos.id, id));
  return photo ?? null;
}

/** Previous/next photo ids in the timeline order (newer = prev). */
export async function getNeighbors(photo: Photo) {
  const d = ts(photo.takenAt ?? photo.uploadedAt);
  const [newer] = await db
    .select({ id: photos.id })
    .from(photos)
    .where(or(sql`${sortDate} > ${d}`, and(eq(sortDate, d), sql`${photos.id} > ${photo.id}`)))
    .orderBy(sortDate, photos.id)
    .limit(1);
  const [older] = await db
    .select({ id: photos.id })
    .from(photos)
    .where(or(lt(sortDate, d), and(eq(sortDate, d), lt(photos.id, photo.id))))
    .orderBy(desc(sortDate), desc(photos.id))
    .limit(1);
  return { prevId: newer?.id ?? null, nextId: older?.id ?? null };
}

export async function getPhotoAlbums(photoId: string) {
  return db
    .select({ id: albums.id, title: albums.title })
    .from(albumPhotos)
    .innerJoin(albums, eq(albums.id, albumPhotos.albumId))
    .where(eq(albumPhotos.photoId, photoId));
}

export async function listAlbums() {
  const cover = db
    .select({ url: photos.url })
    .from(photos)
    .where(
      sql`${photos.id} = coalesce(${albums.coverPhotoId}, (select ap.photo_id from album_photos ap where ap.album_id = ${albums.id} order by ap.added_at desc limit 1))`,
    )
    .limit(1);
  return db
    .select({
      id: albums.id,
      title: albums.title,
      description: albums.description,
      shareSlug: albums.shareSlug,
      createdAt: albums.createdAt,
      count: sql<number>`(select count(*)::int from album_photos ap where ap.album_id = ${albums.id})`,
      coverUrl: sql<string | null>`(${cover})`,
    })
    .from(albums)
    .orderBy(desc(albums.createdAt));
}

export async function getAlbum(id: string) {
  if (!isUuid(id)) return null;
  const [album] = await db.select().from(albums).where(eq(albums.id, id));
  return album ?? null;
}

export async function getAlbumBySlug(slug: string) {
  const [album] = await db.select().from(albums).where(eq(albums.shareSlug, slug));
  return album ?? null;
}

export async function getStats() {
  const [row] = await db
    .select({
      count: sql<number>`count(*)::int`,
      bytes: sql<number>`coalesce(sum(${photos.size}), 0)::bigint`,
    })
    .from(photos);
  return { count: row.count, bytes: Number(row.bytes) };
}

export async function topTags(limit = 30) {
  const rows = await db.execute<{ tag: string; n: number }>(
    sql`select t as tag, count(*)::int as n from photos, unnest(tags) t group by t order by n desc, t limit ${limit}`,
  );
  return [...rows];
}

export function isUuid(s: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
