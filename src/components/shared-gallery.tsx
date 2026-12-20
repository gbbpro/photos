"use client";

import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import type { GridPhoto } from "@/lib/queries";
import { JustifiedGrid } from "./justified-grid";

/** Read-only gallery + lightbox for public share links. */
export function SharedGallery({ photos }: { photos: GridPhoto[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const current = open === null ? null : photos[open];

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowLeft") setOpen((i) => (i! > 0 ? i! - 1 : i));
      if (e.key === "ArrowRight") setOpen((i) => (i! < photos.length - 1 ? i! + 1 : i));
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, photos.length]);

  return (
    <>
      <JustifiedGrid
        photos={photos}
        renderItem={(p, image) => (
          <button
            onClick={() => setOpen(photos.indexOf(p))}
            className="absolute inset-0 overflow-hidden"
            aria-label={p.caption ?? p.filename}
          >
            {image}
          </button>
        )}
      />
      {current && (
        <div className="fixed inset-0 z-50 bg-black">
          <Image
            key={current.id}
            src={current.url}
            alt={current.caption ?? current.filename}
            fill
            sizes="100vw"
            placeholder={current.blurDataUrl ? "blur" : "empty"}
            blurDataURL={current.blurDataUrl ?? undefined}
            className="object-contain"
          />
          <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent p-3">
            <button onClick={() => setOpen(null)} aria-label="Close" className="rounded-full p-2.5 hover:bg-white/10">
              <X className="size-5" />
            </button>
            <span className="text-sm text-neutral-400">
              {open! + 1} / {photos.length}
            </span>
            <a
              href={current.url}
              download={current.filename}
              target="_blank"
              rel="noreferrer"
              className="ml-auto rounded-full p-2.5 hover:bg-white/10"
              aria-label="Download"
            >
              <Download className="size-5" />
            </a>
          </div>
          {current.caption && (
            <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-6 text-center text-sm">
              {current.caption}
            </p>
          )}
          {open! > 0 && (
            <button
              onClick={() => setOpen(open! - 1)}
              className="absolute top-1/2 left-4 -translate-y-1/2 rounded-full bg-black/40 p-3 backdrop-blur hover:bg-black/70"
              aria-label="Previous"
            >
              <ChevronLeft className="size-6" />
            </button>
          )}
          {open! < photos.length - 1 && (
            <button
              onClick={() => setOpen(open! + 1)}
              className="absolute top-1/2 right-4 -translate-y-1/2 rounded-full bg-black/40 p-3 backdrop-blur hover:bg-black/70"
              aria-label="Next"
            >
              <ChevronRight className="size-6" />
            </button>
          )}
        </div>
      )}
    </>
  );
}
