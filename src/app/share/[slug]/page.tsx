import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SharedGallery } from "@/components/shared-gallery";
import { GridSkeleton } from "@/components/skeletons";
import { getAlbumBySlug, listPhotos } from "@/lib/queries";

export const metadata: Metadata = { title: "Shared album", robots: { index: false } };

export default function SharePage({ params }: PageProps<"/share/[slug]">) {
  return (
    <main className="mx-auto max-w-[1800px] px-2 py-8 sm:px-4">
      <Suspense fallback={<GridSkeleton />}>
        <Shared params={params} />
      </Suspense>
    </main>
  );
}

async function Shared({ params }: Pick<PageProps<"/share/[slug]">, "params">) {
  const { slug } = await params;
  const album = await getAlbumBySlug(slug);
  if (!album) notFound();

  // Public albums are read-only; load them in full (paged in DB, capped for sanity).
  const photos = [];
  let cursor = null;
  do {
    const page = await listPhotos({ albumId: album.id }, cursor);
    photos.push(...page.photos);
    cursor = page.nextCursor;
  } while (cursor && photos.length < 1000);

  return (
    <>
      <header className="mb-8 px-1">
        <h1 className="text-3xl font-semibold tracking-tight">{album.title}</h1>
        {album.description && <p className="mt-2 max-w-2xl text-neutral-400">{album.description}</p>}
        <p className="mt-2 text-sm text-neutral-500">{photos.length} photos</p>
      </header>
      <SharedGallery photos={photos} />
    </>
  );
}
