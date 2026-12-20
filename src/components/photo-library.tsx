"use client";

import clsx from "clsx";
import { Check, FolderPlus, Heart, Loader2, Trash2, X, FolderMinus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { addToAlbum, createAlbum, deletePhotos, loadMorePhotos, removeFromAlbum, setFavorite } from "@/app/actions";
import { monthKey, monthLabel } from "@/lib/format";
import type { Cursor, GridPhoto, PhotoFilter } from "@/lib/queries";
import { JustifiedGrid } from "./justified-grid";

type AlbumOption = { id: string; title: string };

export function PhotoLibrary({
  initial,
  initialCursor,
  filter,
  albums,
  groupByMonth = true,
}: {
  initial: GridPhoto[];
  initialCursor: Cursor;
  filter: PhotoFilter;
  albums: AlbumOption[];
  groupByMonth?: boolean;
}) {
  const [extra, setExtra] = useState<GridPhoto[]>([]);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [rawSelected, setSelected] = useState<Set<string>>(new Set());
  const lastClicked = useRef<number | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  // Server data changed (mutation / new filter): reset pagination.
  const [source, setSource] = useState(initial);
  if (source !== initial) {
    setSource(initial);
    setExtra([]);
    setCursor(initialCursor);
  }

  const all = useMemo(() => {
    const seen = new Set(initial.map((p) => p.id));
    return [...initial, ...extra.filter((p) => !seen.has(p.id))];
  }, [initial, extra]);

  // Ignore selections for photos that disappeared (deleted / removed from album).
  const selected = useMemo(() => {
    const ids = new Set(all.map((p) => p.id));
    return new Set([...rawSelected].filter((id) => ids.has(id)));
  }, [all, rawSelected]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor) return;
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting || loading) return;
        setLoading(true);
        try {
          const res = await loadMorePhotos(filter, cursor);
          setExtra((xs) => [...xs, ...res.photos]);
          setCursor(res.nextCursor);
        } finally {
          setLoading(false);
        }
      },
      { rootMargin: "1200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, filter, loading]);

  const selecting = selected.size > 0;

  function toggle(id: string, index: number, shift: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      if (shift && lastClicked.current !== null) {
        const [a, b] = [lastClicked.current, index].sort((x, y) => x - y);
        all.slice(a, b + 1).forEach((p) => next.add(p.id));
      } else if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    lastClicked.current = index;
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(new Set());
      if ((e.metaKey || e.ctrlKey) && e.key === "a" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        setSelected(new Set(all.map((p) => p.id)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [all]);

  const groups = useMemo(() => {
    if (!groupByMonth) return [{ key: "all", label: null as string | null, photos: all }];
    const out: { key: string; label: string | null; photos: GridPhoto[] }[] = [];
    for (const p of all) {
      const k = monthKey(p.date);
      if (out.at(-1)?.key !== k) out.push({ key: k, label: monthLabel(p.date), photos: [] });
      out.at(-1)!.photos.push(p);
    }
    return out;
  }, [all, groupByMonth]);

  const indexOf = useMemo(() => new Map(all.map((p, i) => [p.id, i])), [all]);

  return (
    <>
      {selecting && (
        <SelectionBar
          ids={[...selected]}
          photos={all}
          albums={albums}
          albumId={filter.albumId}
          onClear={() => setSelected(new Set())}
        />
      )}

      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.key}>
            {g.label && (
              <h2 className="sticky top-14 z-10 -mx-1 mb-2 bg-neutral-950/80 px-1 py-2 text-sm font-semibold text-neutral-300 backdrop-blur">
                {g.label}
              </h2>
            )}
            <JustifiedGrid
              photos={g.photos}
              renderItem={(p, image) => {
                const isSel = selected.has(p.id);
                const i = indexOf.get(p.id)!;
                return (
                  <div className="group absolute inset-0 overflow-hidden">
                    <Link
                      href={`/photos/${p.id}`}
                      onClick={(e) => {
                        if (selecting || e.shiftKey) {
                          e.preventDefault();
                          toggle(p.id, i, e.shiftKey);
                        }
                      }}
                      className={clsx(
                        "absolute inset-0 block transition-transform duration-200",
                        isSel && "scale-[0.88] overflow-hidden rounded-lg",
                      )}
                    >
                      {image}
                      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
                    </Link>
                    <button
                      onClick={() => toggle(p.id, i, false)}
                      aria-label={isSel ? "Deselect" : "Select"}
                      className={clsx(
                        "absolute top-2 left-2 grid size-6 place-items-center rounded-full border-2 transition",
                        isSel
                          ? "border-sky-400 bg-sky-400 text-black opacity-100"
                          : "border-white/80 bg-black/20 text-transparent opacity-0 group-hover:opacity-100",
                        selecting && "opacity-100",
                      )}
                    >
                      <Check className="size-3.5" strokeWidth={3} />
                    </button>
                    {p.favorite && (
                      <Heart className="pointer-events-none absolute right-2 bottom-2 size-4 fill-white text-white drop-shadow" />
                    )}
                  </div>
                );
              }}
            />
          </section>
        ))}
      </div>

      <div ref={sentinel} className="flex h-24 items-center justify-center">
        {loading && <Loader2 className="size-5 animate-spin text-neutral-500" />}
      </div>
    </>
  );
}

function SelectionBar({
  ids,
  photos,
  albums,
  albumId,
  onClear,
}: {
  ids: string[];
  photos: GridPhoto[];
  albums: AlbumOption[];
  albumId?: string;
  onClear: () => void;
}) {
  const [pending, start] = useTransition();
  const [menu, setMenu] = useState(false);
  const allFav = ids.every((id) => photos.find((p) => p.id === id)?.favorite);

  const run = (fn: () => Promise<unknown>, clear = false) =>
    start(async () => {
      await fn();
      if (clear) onClear();
    });

  return (
    <div className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-neutral-900/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1800px] items-center gap-2 px-4">
        <button onClick={onClear} className="rounded-full p-2 hover:bg-white/10" aria-label="Clear selection">
          <X className="size-5" />
        </button>
        <span className="font-medium">{ids.length} selected</span>
        {pending && <Loader2 className="size-4 animate-spin text-neutral-400" />}
        <div className="ml-auto flex items-center gap-1">
          <ToolButton
            icon={<Heart className={clsx("size-4", allFav && "fill-current")} />}
            label={allFav ? "Unfavorite" : "Favorite"}
            onClick={() => run(() => setFavorite(ids, !allFav))}
          />
          <div className="relative">
            <ToolButton
              icon={<FolderPlus className="size-4" />}
              label="Add to album"
              onClick={() => setMenu((m) => !m)}
            />
            {menu && (
              <div className="absolute right-0 mt-2 max-h-80 w-60 overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 p-1 shadow-2xl">
                <button
                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-sky-400 hover:bg-white/5"
                  onClick={() => {
                    const title = prompt("New album name");
                    setMenu(false);
                    if (title) run(() => createAlbum(title, ids), true);
                  }}
                >
                  + New album…
                </button>
                {albums.map((a) => (
                  <button
                    key={a.id}
                    className="w-full truncate rounded-lg px-3 py-2 text-left text-sm hover:bg-white/5"
                    onClick={() => {
                      setMenu(false);
                      run(() => addToAlbum(a.id, ids), true);
                    }}
                  >
                    {a.title}
                  </button>
                ))}
              </div>
            )}
          </div>
          {albumId && (
            <ToolButton
              icon={<FolderMinus className="size-4" />}
              label="Remove from album"
              onClick={() => run(() => removeFromAlbum(albumId, ids), true)}
            />
          )}
          <ToolButton
            icon={<Trash2 className="size-4" />}
            label="Delete"
            danger
            onClick={() => {
              if (confirm(`Permanently delete ${ids.length} photo${ids.length > 1 ? "s" : ""}?`))
                run(() => deletePhotos(ids), true);
            }}
          />
        </div>
      </div>
    </div>
  );
}

function ToolButton({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={clsx(
        "flex items-center gap-2 rounded-full px-3 py-2 text-sm hover:bg-white/10",
        danger && "text-red-400",
      )}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}
