import { Loader2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PhotoViewer } from "@/components/photo-viewer";
import { aiEnabled } from "@/lib/ai";
import { getNeighbors, getPhoto, getPhotoAlbums, listAlbums } from "@/lib/queries";

export async function generateMetadata({ params }: PageProps<"/photos/[id]">): Promise<Metadata> {
  const photo = await getPhoto((await params).id);
  return { title: photo?.caption ?? photo?.filename ?? "Photo" };
}

export default function PhotoPage({ params }: PageProps<"/photos/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-40 grid place-items-center bg-black">
          <Loader2 className="size-6 animate-spin text-neutral-500" />
        </div>
      }
    >
      <Photo params={params} />
    </Suspense>
  );
}

async function Photo({ params }: Pick<PageProps<"/photos/[id]">, "params">) {
  const { id } = await params;
  const photo = await getPhoto(id);
  if (!photo) notFound();
  const [neighbors, photoAlbums, albums] = await Promise.all([
    getNeighbors(photo),
    getPhotoAlbums(photo.id),
    listAlbums(),
  ]);
  return (
    <PhotoViewer
      photo={photo}
      prevId={neighbors.prevId}
      nextId={neighbors.nextId}
      photoAlbums={photoAlbums}
      albums={albums.map(({ id, title }) => ({ id, title }))}
      aiEnabled={aiEnabled()}
    />
  );
}
