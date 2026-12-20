"use client";

import clsx from "clsx";
import { FolderHeart, Heart, Images, LogOut, Search, Sparkles, Upload } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logout } from "@/app/actions";
import { Logo } from "./logo";
import { useUpload } from "./upload-provider";

const NAV = [
  { href: "/", label: "Library", icon: Images },
  { href: "/favorites", label: "Favorites", icon: Heart },
  { href: "/albums", label: "Albums", icon: FolderHeart },
  { href: "/explore", label: "Explore", icon: Sparkles },
];

export function Header({ authEnabled }: { authEnabled: boolean }) {
  const pathname = usePathname();
  const { openPicker } = useUpload();
  const albumId = pathname.match(/^\/albums\/([0-9a-f-]{36})/)?.[1];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/5 bg-neutral-950/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1800px] items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <Logo className="size-7" />
            <span className="hidden sm:inline">Photos</span>
          </Link>

          <nav className="ml-2 hidden items-center gap-1 md:flex">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={clsx(
                  "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm transition",
                  (href === "/" ? pathname === "/" : pathname.startsWith(href))
                    ? "bg-white/10 text-white"
                    : "text-neutral-400 hover:text-white",
                )}
              >
                <Icon className="size-4" />
                {label}
              </Link>
            ))}
          </nav>

          <SearchBox />

          <button
            onClick={() => openPicker(albumId)}
            className="flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-black transition hover:bg-neutral-200"
          >
            <Upload className="size-4" />
            <span className="hidden sm:inline">Upload</span>
          </button>
          {authEnabled && (
            <form action={logout}>
              <button
                className="rounded-full p-2 text-neutral-400 hover:text-white"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="size-4" />
              </button>
            </form>
          )}
        </div>
      </header>

      {/* Mobile bottom nav (outside <header>: its backdrop-filter would trap position:fixed) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-white/10 bg-neutral-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={clsx(
              "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]",
              (href === "/" ? pathname === "/" : pathname.startsWith(href)) ? "text-white" : "text-neutral-500",
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const [value, setValue] = useState(urlQ);
  const [syncedQ, setSyncedQ] = useState(urlQ);
  if (urlQ !== syncedQ) {
    setSyncedQ(urlQ);
    setValue(urlQ);
  }
  const ref = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // "/" focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function update(v: string) {
    setValue(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const base = pathname === "/favorites" ? "/favorites" : "/";
      const next = new URLSearchParams();
      if (v.trim()) next.set("q", v.trim());
      router.replace(next.size ? `${base}?${next}` : base);
    }, 300);
  }

  return (
    <label className="relative mx-auto flex w-full max-w-md items-center">
      <Search className="pointer-events-none absolute left-3 size-4 text-neutral-500" />
      <input
        ref={ref}
        value={value}
        onChange={(e) => update(e.target.value)}
        placeholder="Search photos, tags, cameras…"
        className="h-9 w-full rounded-full border border-white/10 bg-white/5 pr-10 pl-9 text-sm outline-none placeholder:text-neutral-500 focus:border-white/25 focus:bg-white/10"
      />
      <kbd className="pointer-events-none absolute right-3 hidden rounded border border-white/15 px-1.5 text-[10px] text-neutral-500 sm:block">
        /
      </kbd>
    </label>
  );
}
