"use client";

import { upload } from "@vercel/blob/client";
import { CheckCircle2, ImagePlus, Loader2, X, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPhoto } from "@/app/actions";
import { processImage } from "@/lib/process-image";

const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
const CONCURRENCY = 3;

type Item = {
  id: string;
  name: string;
  progress: number;
  status: "queued" | "uploading" | "saving" | "done" | "error";
  error?: string;
};

type Ctx = { openPicker: (albumId?: string) => void; addFiles: (files: File[], albumId?: string) => void };
const UploadContext = createContext<Ctx | null>(null);

export function useUpload() {
  const ctx = useContext(UploadContext);
  if (!ctx) throw new Error("useUpload must be used within UploadProvider");
  return ctx;
}

async function uploadLocal(file: File, onProgress: (p: number) => void) {
  return new Promise<{ url: string; pathname: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress((e.loaded / e.total) * 100);
    xhr.onload = () =>
      xhr.status < 300 ? resolve(JSON.parse(xhr.responseText)) : reject(new Error(xhr.responseText || xhr.statusText));
    xhr.onerror = () => reject(new Error("Network error"));
    const fd = new FormData();
    fd.append("file", file);
    xhr.send(fd);
  });
}

export function UploadProvider({
  children,
  storageMode,
}: {
  children: React.ReactNode;
  storageMode: "blob" | "local";
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerAlbum = useRef<string | undefined>(undefined);
  const queue = useRef<{ item: Item; file: File; albumId?: string }[]>([]);
  const active = useRef(0);

  const patch = useCallback((id: string, p: Partial<Item>) => {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  }, []);

  const pump = useCallback(
    function pump() {
      while (active.current < CONCURRENCY && queue.current.length) {
        const job = queue.current.shift()!;
        active.current++;
        (async () => {
          const { item, file, albumId } = job;
          try {
            patch(item.id, { status: "uploading" });
            const meta = await processImage(file);
            const onProgress = (p: number) => patch(item.id, { progress: Math.min(99, p) });
            const stored =
              storageMode === "blob"
                ? await upload(`photos/${file.name}`, file, {
                    access: "public",
                    handleUploadUrl: "/api/upload",
                    multipart: file.size > 8 * 1024 * 1024,
                    onUploadProgress: (e) => onProgress(e.percentage),
                  })
                : await uploadLocal(file, onProgress);
            patch(item.id, { status: "saving", progress: 100 });
            await createPhoto({
              ...meta,
              url: stored.url,
              pathname: stored.pathname,
              filename: file.name,
              mimeType: file.type,
              size: file.size,
              albumId: albumId ?? null,
            });
            patch(item.id, { status: "done" });
          } catch (err) {
            patch(item.id, { status: "error", error: (err as Error).message });
          } finally {
            active.current--;
            pump();
          }
        })();
      }
    },
    [patch, storageMode],
  );

  const addFiles = useCallback(
    (files: File[], albumId?: string) => {
      const images = files.filter((f) => ACCEPT.includes(f.type));
      const rejected = files.filter((f) => !ACCEPT.includes(f.type));
      const newItems: Item[] = [
        ...images.map((f) => ({ id: crypto.randomUUID(), name: f.name, progress: 0, status: "queued" as const })),
        ...rejected.map((f) => ({
          id: crypto.randomUUID(),
          name: f.name,
          progress: 0,
          status: "error" as const,
          error: f.type === "image/heic" ? "HEIC isn't supported yet — export as JPEG" : "Unsupported file type",
        })),
      ];
      setItems((xs) => [...xs.filter((x) => x.status !== "done"), ...newItems]);
      images.forEach((file, i) => queue.current.push({ item: newItems[i], file, albumId }));
      pump();
    },
    [pump],
  );

  const openPicker = useCallback((albumId?: string) => {
    pickerAlbum.current = albumId;
    inputRef.current?.click();
  }, []);

  // Whole-window drag & drop.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const albumId = document.querySelector<HTMLElement>("[data-album-id]")?.dataset.albumId;
      addFiles(Array.from(e.dataTransfer?.files ?? []), albumId);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [addFiles]);

  // Paste images from the clipboard.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) addFiles(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles]);

  const busy = items.some((i) => i.status === "queued" || i.status === "uploading" || i.status === "saving");
  const done = items.filter((i) => i.status === "done").length;
  const failed = items.some((i) => i.status === "error");

  // Auto-dismiss the panel a few seconds after a fully successful batch.
  useEffect(() => {
    if (busy || failed || !items.length) return;
    const t = setTimeout(() => setItems([]), 4000);
    return () => clearTimeout(t);
  }, [busy, failed, items.length]);

  return (
    <UploadContext value={{ openPicker, addFiles }}>
      {children}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT.join(",")}
        multiple
        hidden
        onChange={(e) => {
          addFiles(Array.from(e.target.files ?? []), pickerAlbum.current);
          e.target.value = "";
        }}
      />

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-white/40 px-16 py-12 text-white">
            <ImagePlus className="size-12" />
            <p className="text-lg font-medium">Drop photos to upload</p>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="fixed right-4 bottom-4 z-40 w-80 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/95 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-sm">
            <span className="font-medium">
              {busy ? `Uploading… ${done}/${items.length}` : `${done} of ${items.length} uploaded`}
            </span>
            {!busy && (
              <button onClick={() => setItems([])} className="text-neutral-400 hover:text-white" aria-label="Dismiss">
                <X className="size-4" />
              </button>
            )}
          </div>
          <ul className="max-h-64 overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                {item.status === "done" ? (
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                ) : item.status === "error" ? (
                  <XCircle className="size-4 shrink-0 text-red-400" />
                ) : (
                  <Loader2 className="size-4 shrink-0 animate-spin text-neutral-400" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate">{item.name}</p>
                  {item.error ? (
                    <p className="truncate text-xs text-red-400" title={item.error}>
                      {item.error}
                    </p>
                  ) : (
                    item.status !== "done" && (
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-sky-400 transition-[width]" style={{ width: `${item.progress}%` }} />
                      </div>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </UploadContext>
  );
}
