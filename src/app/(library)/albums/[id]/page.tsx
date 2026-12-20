import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AlbumHeader } from "@/components/album-controls";
import { LibraryView } from "@/components/library-view";
import { GridSkeleton } from "@/components/skeletons";
import { getAlbum } from "@/lib/queries";

export default function AlbumPage({ params }: PageProps<"/albums/[id]">) {
  return (
    <>
      <Link
        href="/albums"
        className="mb-2 inline-flex items-center gap-1 px-1 text-sm text-neutral-400 hover:text-white"
      >
        <ChevronLeft className="size-4" /> Albums
      </Link>
      <Suspense fallback={<GridSkeleton />}>
        <Album params={params} />
      </Suspense>
    </>
  );
}

async function Album({ params }: Pick<PageProps<"/albums/[id]">, "params">) {
  const { id } = await params;
  const album = await getAlbum(id);
  if (!album) notFound();
  return (
    <div data-album-id={album.id}>
      <AlbumHeader album={album} />
      <LibraryView
        filter={{ albumId: album.id }}
        groupByMonth={false}
        empty={{
          title: "This album is empty",
          body: "Drop photos here to upload them straight into this album, or add existing ones from your library.",
        }}
      />
    </div>
  );
}
