import { pgTable, uuid, text, integer, real, boolean, timestamp, primaryKey, index } from "drizzle-orm/pg-core";

export const photos = pgTable(
  "photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    url: text("url").notNull(),
    pathname: text("pathname").notNull(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    blurDataUrl: text("blur_data_url"),
    dominantColor: text("dominant_color"),
    takenAt: timestamp("taken_at", { withTimezone: true }),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
    cameraMake: text("camera_make"),
    cameraModel: text("camera_model"),
    lens: text("lens"),
    focalLength: real("focal_length"),
    aperture: real("aperture"),
    exposureTime: real("exposure_time"),
    iso: integer("iso"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    caption: text("caption"),
    tags: text("tags").array().notNull().default([]),
    favorite: boolean("favorite").notNull().default(false),
    aiStatus: text("ai_status", { enum: ["none", "pending", "done", "error"] })
      .notNull()
      .default("none"),
  },
  (t) => [index("photos_sort_idx").on(t.takenAt, t.id), index("photos_tags_idx").using("gin", t.tags)],
);

export const albums = pgTable("albums", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  coverPhotoId: uuid("cover_photo_id").references(() => photos.id, { onDelete: "set null" }),
  shareSlug: text("share_slug").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const albumPhotos = pgTable(
  "album_photos",
  {
    albumId: uuid("album_id")
      .notNull()
      .references(() => albums.id, { onDelete: "cascade" }),
    photoId: uuid("photo_id")
      .notNull()
      .references(() => photos.id, { onDelete: "cascade" }),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.albumId, t.photoId] })],
);

export type Photo = typeof photos.$inferSelect;
export type NewPhoto = typeof photos.$inferInsert;
export type Album = typeof albums.$inferSelect;
