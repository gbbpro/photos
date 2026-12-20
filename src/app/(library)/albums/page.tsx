import { FolderHeart, Link2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { NewAlbumButton } from "@/components/album-controls";
import { PageTitle } from "@/components/skeletons";
import { listAlbums } from "@/lib/queries";

export const metadata = { title: "Albums" };

export default function AlbumsPage() {
  return (
    <>
      <PageTitle sub={<NewAlbumButton />}>Albums</PageTitle>
      <Suspense fallback={<AlbumGridSkeleton />}>
        <AlbumGrid />
      </Suspense>
    </>
  );
}

async function AlbumGrid() {
  const albums = await listAlbums();
  if (!albums.length)
    return (
      <div className="flex flex-col items-center gap-3 py-32 text-center text-neutral-400">
        <FolderHeart className="size-10" />
        <p>No albums yet. Create one, or select photos in your library and choose “Add to album”.</p>
      </div>
    );
  return (
    <div className="grid grid-cols-2 gap-4 px-1 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {albums.map((a) => (
        <Link key={a.id} href={`/albums/${a.id}`} className="group">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-white/5">
            {a.coverUrl ? (
              <Image
                src={a.coverUrl}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, 300px"
                className="object-cover transition duration-300 group-hover:scale-105"
              />
            ) : (
              <FolderHeart className="absolute inset-0 m-auto size-10 text-neutral-600" />
            )}
            {a.shareSlug && (
              <span className="absolute top-2 right-2 rounded-full bg-black/60 p-1.5" title="Shared publicly">
                <Link2 className="size-3.5" />
              </span>
            )}
          </div>
          <p className="mt-2 truncate font-medium">{a.title}</p>
          <p className="text-sm text-neutral-400">
            {a.count} photo{a.count === 1 ? "" : "s"}
          </p>
        </Link>
      ))}
    </div>
  );
}

function AlbumGridSkeleton() {
  return (
    <div className="grid animate-pulse grid-cols-2 gap-4 px-1 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i}>
          <div className="aspect-square rounded-xl bg-white/5" />
          <div className="mt-2 h-4 w-2/3 rounded bg-white/5" />
        </div>
      ))}
    </div>
  );
}
