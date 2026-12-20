"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import type { GridPhoto } from "@/lib/queries";

/** Flickr-style justified rows using flex-grow proportional to aspect ratio. */
export function JustifiedGrid({
  photos,
  rowHeight = 220,
  renderItem,
}: {
  photos: GridPhoto[];
  rowHeight?: number;
  renderItem: (photo: GridPhoto, image: ReactNode) => ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-1 after:grow-[999] after:content-['']">
      {photos.map((p, i) => {
        const ratio = p.width / p.height;
        return (
          <div key={p.id} className="relative" style={{ flexGrow: ratio, flexBasis: `${ratio * rowHeight}px` }}>
            <div style={{ paddingBottom: `${100 / ratio}%` }} />
            {renderItem(
              p,
              <Image
                src={p.url}
                alt={p.caption ?? p.filename}
                fill
                sizes={`(max-width: 640px) 50vw, ${Math.round(ratio * rowHeight * 1.4)}px`}
                placeholder={p.blurDataUrl ? "blur" : "empty"}
                blurDataURL={p.blurDataUrl ?? undefined}
                priority={i < 8}
                className="object-cover"
                style={{ backgroundColor: p.dominantColor ?? "#222" }}
              />,
            )}
          </div>
        );
      })}
    </div>
  );
}
