"use client";

import { Check, Copy, Link2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createAlbum, deleteAlbum, setAlbumSharing, updateAlbum } from "@/app/actions";
import type { Album } from "@/db/schema";
import { useUpload } from "./upload-provider";

export function NewAlbumButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        const title = prompt("Album name");
        if (title?.trim())
          start(async () => {
            const { id } = await createAlbum(title);
            router.push(`/albums/${id}`);
          });
      }}
      className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/15"
    >
      <Plus className="size-4" /> New album
    </button>
  );
}

export function AlbumHeader({ album }: { album: Album }) {
  const { openPicker } = useUpload();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const sharePath = album.shareSlug ? `/share/${album.shareSlug}` : null;

  return (
    <div className="mb-6 px-1">
      {editing ? (
        <form
          action={(fd) =>
            start(async () => {
              await updateAlbum(album.id, {
                title: String(fd.get("title")),
                description: String(fd.get("description") || "") || null,
              });
              setEditing(false);
            })
          }
          className="flex max-w-xl flex-col gap-2"
        >
          <input
            name="title"
            defaultValue={album.title}
            autoFocus
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-2xl font-semibold outline-none focus:border-white/30"
          />
          <textarea
            name="description"
            defaultValue={album.description ?? ""}
            placeholder="Add a description"
            rows={2}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/30"
          />
          <div className="flex gap-2">
            <button disabled={pending} className="rounded-full bg-white px-4 py-1.5 text-sm font-medium text-black">
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-full px-4 py-1.5 text-sm">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <h1 className="text-3xl font-semibold tracking-tight">{album.title}</h1>
          {album.description && <p className="mt-1 max-w-2xl text-neutral-400">{album.description}</p>}
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <Btn onClick={() => openPicker(album.id)} icon={<Upload className="size-4" />}>
          Add photos
        </Btn>
        <Btn onClick={() => setEditing(true)} icon={<Pencil className="size-4" />}>
          Edit
        </Btn>
        <Btn
          onClick={() => start(async () => void (await setAlbumSharing(album.id, !album.shareSlug)))}
          icon={<Link2 className="size-4" />}
        >
          {album.shareSlug ? "Stop sharing" : "Share link"}
        </Btn>
        {sharePath && (
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(location.origin + sharePath);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="flex max-w-full items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1.5 text-sky-300"
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            <span className="truncate">{copied ? "Copied!" : `Copy link · ${sharePath}`}</span>
          </button>
        )}
        <Btn
          onClick={() => {
            if (confirm(`Delete album “${album.title}”? Photos stay in your library.`))
              start(() => deleteAlbum(album.id));
          }}
          icon={<Trash2 className="size-4" />}
          danger
        >
          Delete album
        </Btn>
      </div>
    </div>
  );
}

function Btn({
  children,
  icon,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 hover:bg-white/10 ${danger ? "text-red-400" : ""}`}
    >
      {icon}
      {children}
    </button>
  );
}
