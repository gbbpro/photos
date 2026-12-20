import { X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { LibraryView } from "@/components/library-view";
import { GridSkeleton } from "@/components/skeletons";

export default function LibraryPage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Library searchParams={searchParams} />
    </Suspense>
  );
}

async function Library({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const tag = typeof sp.tag === "string" ? sp.tag : undefined;
  return (
    <>
      {(q || tag) && (
        <div className="mb-4 flex items-center gap-2 px-1 text-sm text-neutral-400">
          Showing results for
          <span className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-white">
            {tag ? `#${tag}` : `“${q}”`}
            <Link href="/" aria-label="Clear filter" className="text-neutral-400 hover:text-white">
              <X className="size-3.5" />
            </Link>
          </span>
        </div>
      )}
      <LibraryView
        filter={{ q, tag }}
        empty={
          q || tag
            ? { title: "No matches", body: "Try a different search term.", upload: false }
            : {
                title: "Your library is empty",
                body: "Drag photos anywhere onto this page, paste them, or use the upload button.",
              }
        }
      />
    </>
  );
}
