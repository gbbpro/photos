import { listAlbums, listPhotos, type PhotoFilter } from "@/lib/queries";
import { EmptyState } from "./empty-state";
import { PhotoLibrary } from "./photo-library";

/** Server component: loads the first page for a filter and hands off to the client grid. */
export async function LibraryView({
  filter,
  empty,
  groupByMonth,
}: {
  filter: PhotoFilter;
  empty: { title: string; body: string; upload?: boolean };
  groupByMonth?: boolean;
}) {
  const [{ photos, nextCursor }, albums] = await Promise.all([listPhotos(filter), listAlbums()]);
  if (!photos.length) return <EmptyState {...empty} />;
  return (
    <PhotoLibrary
      initial={photos}
      initialCursor={nextCursor}
      filter={filter}
      albums={albums.map(({ id, title }) => ({ id, title }))}
      groupByMonth={groupByMonth}
    />
  );
}
