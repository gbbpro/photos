import { Suspense } from "react";
import { LibraryView } from "@/components/library-view";
import { GridSkeleton, PageTitle } from "@/components/skeletons";

export const metadata = { title: "Favorites" };

export default function FavoritesPage({ searchParams }: PageProps<"/favorites">) {
  return (
    <>
      <PageTitle>Favorites</PageTitle>
      <Suspense fallback={<GridSkeleton />}>
        <Favorites searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Favorites({ searchParams }: Pick<PageProps<"/favorites">, "searchParams">) {
  const { q } = await searchParams;
  return (
    <LibraryView
      filter={{ favorites: true, q: typeof q === "string" ? q : undefined }}
      empty={{
        title: "No favorites yet",
        body: "Tap the heart on any photo (or press F) to add it here.",
        upload: false,
      }}
    />
  );
}
