"use client";

import clsx from "clsx";
import {
  Aperture,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderPlus,
  Heart,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import {
  addToAlbum,
  deletePhotos,
  reanalyzePhoto,
  removeFromAlbum,
  setAlbumCover,
  setFavorite,
  updatePhoto,
} from "@/app/actions";
import type { Photo } from "@/db/schema";
import { dateTimeLabel, formatBytes, formatExposure } from "@/lib/format";

type AlbumRef = { id: string; title: string };

export function PhotoViewer({
  photo,
  prevId,
  nextId,
  photoAlbums,
  albums,
  aiEnabled,
}: {
  photo: Photo;
  prevId: string | null;
  nextId: string | null;
  photoAlbums: AlbumRef[];
  albums: AlbumRef[];
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const [showInfo, setShowInfo] = useState(true);
  const [pending, start] = useTransition();
  const [fav, setFav] = useOptimistic(photo.favorite);

  const close = () => router.push("/");

  useEffect(() => {
    if (prevId) router.prefetch(`/photos/${prevId}`);
    if (nextId) router.prefetch(`/photos/${nextId}`);
  }, [prevId, nextId, router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === "Escape") e.target.blur();
        return;
      }
      if (e.key === "ArrowLeft" && prevId) router.replace(`/photos/${prevId}`);
      else if (e.key === "ArrowRight" && nextId) router.replace(`/photos/${nextId}`);
      else if (e.key === "Escape") router.push("/");
      else if (e.key === "i") setShowInfo((s) => !s);
      else if (e.key === "f") toggleFav();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // While AI analysis runs in the background, poll for the result.
  useEffect(() => {
    if (photo.aiStatus !== "pending") return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [photo.aiStatus, router]);

  // Swipe navigation on touch devices.
  const [touchX, setTouchX] = useState<number | null>(null);

  function toggleFav() {
    const next = !fav;
    start(async () => {
      setFav(next);
      await setFavorite([photo.id], next);
    });
  }

  return (
    <div className="fixed inset-0 z-40 flex bg-black text-white">
      <div
        className="relative flex-1"
        onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX === null) return;
          const dx = e.changedTouches[0].clientX - touchX;
          if (dx > 60 && prevId) router.replace(`/photos/${prevId}`);
          if (dx < -60 && nextId) router.replace(`/photos/${nextId}`);
          setTouchX(null);
        }}
      >
        <Image
          key={photo.id}
          src={photo.url}
          alt={photo.caption ?? photo.filename}
          fill
          priority
          sizes={showInfo ? "(max-width: 1024px) 100vw, calc(100vw - 360px)" : "100vw"}
          placeholder={photo.blurDataUrl ? "blur" : "empty"}
          blurDataURL={photo.blurDataUrl ?? undefined}
          className="object-contain"
        />

        <div className="absolute inset-x-0 top-0 flex items-center gap-1 bg-gradient-to-b from-black/70 to-transparent p-3">
          <IconBtn label="Close (Esc)" onClick={close}>
            <X className="size-5" />
          </IconBtn>
          <div className="ml-auto flex items-center gap-1">
            {pending && <Loader2 className="mr-2 size-4 animate-spin text-neutral-400" />}
            <IconBtn label="Favorite (F)" onClick={toggleFav}>
              <Heart className={clsx("size-5", fav && "fill-red-500 text-red-500")} />
            </IconBtn>
            <a
              href={photo.url}
              download={photo.filename}
              target="_blank"
              rel="noreferrer"
              title="Download original"
              className="rounded-full p-2.5 hover:bg-white/10"
            >
              <Download className="size-5" />
            </a>
            <IconBtn
              label="Delete"
              onClick={() => {
                if (!confirm("Permanently delete this photo?")) return;
                start(async () => {
                  await deletePhotos([photo.id]);
                  router.replace(nextId ? `/photos/${nextId}` : prevId ? `/photos/${prevId}` : "/");
                });
              }}
            >
              <Trash2 className="size-5" />
            </IconBtn>
            <IconBtn label="Info (I)" onClick={() => setShowInfo((s) => !s)}>
              <Info className={clsx("size-5", showInfo && "text-sky-400")} />
            </IconBtn>
          </div>
        </div>

        {prevId && (
          <NavArrow href={`/photos/${prevId}`} side="left">
            <ChevronLeft className="size-6" />
          </NavArrow>
        )}
        {nextId && (
          <NavArrow href={`/photos/${nextId}`} side="right">
            <ChevronRight className="size-6" />
          </NavArrow>
        )}
      </div>

      {showInfo && (
        <aside className="absolute inset-x-0 bottom-0 max-h-[55vh] overflow-y-auto border-t border-white/10 bg-neutral-950 p-5 lg:static lg:max-h-none lg:w-[360px] lg:border-t-0 lg:border-l">
          <InfoPanel photo={photo} photoAlbums={photoAlbums} albums={albums} aiEnabled={aiEnabled} />
        </aside>
      )}
    </div>
  );
}

function InfoPanel({
  photo,
  photoAlbums,
  albums,
  aiEnabled,
}: {
  photo: Photo;
  photoAlbums: AlbumRef[];
  albums: AlbumRef[];
  aiEnabled: boolean;
}) {
  const [pending, start] = useTransition();
  const [caption, setCaption] = useState(photo.caption ?? "");
  const [syncedCaption, setSyncedCaption] = useState(photo.caption);
  if (photo.caption !== syncedCaption) {
    setSyncedCaption(photo.caption);
    setCaption(photo.caption ?? "");
  }
  const [tagInput, setTagInput] = useState("");

  const settings = [
    photo.aperture && `ƒ/${photo.aperture}`,
    photo.exposureTime && formatExposure(photo.exposureTime),
    photo.focalLength && `${Math.round(photo.focalLength)}mm`,
    photo.iso && `ISO ${photo.iso}`,
  ].filter(Boolean);

  const others = albums.filter((a) => !photoAlbums.some((p) => p.id === a.id));

  return (
    <div className="space-y-6 text-sm">
      <section>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          onBlur={() =>
            caption !== (photo.caption ?? "") && start(() => updatePhoto(photo.id, { caption: caption || null }))
          }
          placeholder={photo.aiStatus === "pending" ? "Generating caption…" : "Add a caption"}
          rows={2}
          className="-m-2 w-full resize-none rounded-lg border border-transparent bg-transparent p-2 text-base outline-none hover:border-white/10 focus:border-white/20 focus:bg-white/5"
        />
        {aiEnabled && (
          <div className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
            <Sparkles className="size-3.5" />
            {photo.aiStatus === "pending" ? (
              <span className="flex items-center gap-1">
                Analyzing with Claude <Loader2 className="size-3 animate-spin" />
              </span>
            ) : (
              <>
                <span>
                  {photo.aiStatus === "error"
                    ? "AI analysis failed"
                    : photo.aiStatus === "done"
                      ? "AI-tagged"
                      : "Not analyzed"}
                </span>
                <button
                  disabled={pending}
                  onClick={() => start(() => reanalyzePhoto(photo.id))}
                  className="ml-auto flex items-center gap-1 rounded-full px-2 py-1 hover:bg-white/10 hover:text-white"
                >
                  <RefreshCw className={clsx("size-3", pending && "animate-spin")} />
                  {photo.aiStatus === "none" ? "Analyze" : "Redo"}
                </button>
              </>
            )}
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-xs font-medium tracking-wide text-neutral-500 uppercase">Tags</h3>
        <div className="flex flex-wrap gap-1.5">
          {photo.tags.map((t) => (
            <span key={t} className="group flex items-center gap-1 rounded-full bg-white/10 py-1 pr-1.5 pl-3">
              <Link href={`/?tag=${encodeURIComponent(t)}`} className="hover:underline">
                {t}
              </Link>
              <button
                aria-label={`Remove ${t}`}
                onClick={() => start(() => updatePhoto(photo.id, { tags: photo.tags.filter((x) => x !== t) }))}
                className="rounded-full p-0.5 text-neutral-500 hover:text-white"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const add = tagInput
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean);
              if (add.length) start(() => updatePhoto(photo.id, { tags: [...photo.tags, ...add] }));
              setTagInput("");
            }}
          >
            <input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="+ add tag"
              className="w-24 rounded-full bg-transparent px-3 py-1 outline-none placeholder:text-neutral-500 focus:w-36 focus:bg-white/5"
            />
          </form>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-medium tracking-wide text-neutral-500 uppercase">Details</h3>
        <Row icon={<Calendar className="size-4" />}>
          <p>{dateTimeLabel(photo.takenAt ?? photo.uploadedAt)}</p>
          {!photo.takenAt && <p className="text-xs text-neutral-500">Upload date (no EXIF date)</p>}
        </Row>
        {(photo.cameraModel || settings.length > 0) && (
          <Row icon={<Aperture className="size-4" />}>
            {photo.cameraModel && (
              <p>
                {photo.cameraModel.startsWith(photo.cameraMake ?? "\u0000")
                  ? photo.cameraModel
                  : [photo.cameraMake, photo.cameraModel].filter(Boolean).join(" ")}
              </p>
            )}
            {photo.lens && <p className="text-neutral-400">{photo.lens}</p>}
            {settings.length > 0 && <p className="text-neutral-400">{settings.join(" · ")}</p>}
          </Row>
        )}
        {photo.latitude != null && photo.longitude != null && (
          <Row icon={<MapPin className="size-4" />}>
            <a
              href={`https://www.openstreetmap.org/?mlat=${photo.latitude}&mlon=${photo.longitude}#map=14/${photo.latitude}/${photo.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
            >
              {photo.latitude.toFixed(4)}, {photo.longitude.toFixed(4)}
            </a>
          </Row>
        )}
        <Row icon={<Info className="size-4" />}>
          <p className="break-all">{photo.filename}</p>
          <p className="text-neutral-400">
            {photo.width} × {photo.height} · {((photo.width * photo.height) / 1e6).toFixed(1)} MP ·{" "}
            {formatBytes(photo.size)}
          </p>
        </Row>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-medium tracking-wide text-neutral-500 uppercase">Albums</h3>
        <div className="space-y-1">
          {photoAlbums.map((a) => (
            <div key={a.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/5">
              <Link href={`/albums/${a.id}`} className="flex-1 truncate">
                {a.title}
              </Link>
              <button
                onClick={() => start(() => setAlbumCover(a.id, photo.id))}
                className="text-xs text-neutral-500 hover:text-white"
              >
                Set cover
              </button>
              <button
                aria-label="Remove from album"
                onClick={() => start(() => removeFromAlbum(a.id, [photo.id]))}
                className="text-neutral-500 hover:text-white"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
          {others.length > 0 && (
            <label className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-neutral-400">
              <FolderPlus className="size-4" />
              <select
                value=""
                onChange={(e) => e.target.value && start(() => addToAlbum(e.target.value, [photo.id]))}
                className="flex-1 bg-transparent outline-none"
              >
                <option value="">Add to album…</option>
                {others.map((a) => (
                  <option key={a.id} value={a.id} className="bg-neutral-900">
                    {a.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!albums.length && <p className="px-2 text-neutral-500">No albums yet.</p>}
        </div>
      </section>
    </div>
  );
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-neutral-500">{icon}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className="rounded-full p-2.5 hover:bg-white/10">
      {children}
    </button>
  );
}

function NavArrow({ href, side, children }: { href: string; side: "left" | "right"; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      replace
      className={clsx(
        "absolute top-1/2 hidden -translate-y-1/2 rounded-full bg-black/40 p-3 opacity-60 backdrop-blur transition hover:bg-black/70 hover:opacity-100 sm:block",
        side === "left" ? "left-4" : "right-4",
      )}
    >
      {children}
    </Link>
  );
}
