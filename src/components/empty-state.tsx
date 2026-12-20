"use client";

import { ImagePlus } from "lucide-react";
import { useUpload } from "./upload-provider";

export function EmptyState({ title, body, upload = true }: { title: string; body: string; upload?: boolean }) {
  const { openPicker } = useUpload();
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-32 text-center">
      <div className="grid size-16 place-items-center rounded-2xl bg-white/5">
        <ImagePlus className="size-8 text-neutral-400" />
      </div>
      <div>
        <h2 className="text-lg font-medium">{title}</h2>
        <p className="mt-1 max-w-sm text-sm text-neutral-400">{body}</p>
      </div>
      {upload && (
        <button
          onClick={() => openPicker()}
          className="rounded-full bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200"
        >
          Upload photos
        </button>
      )}
    </div>
  );
}
