import { Sparkles } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PageTitle } from "@/components/skeletons";
import { aiEnabled } from "@/lib/ai";
import { formatBytes } from "@/lib/format";
import { getStats, topTags } from "@/lib/queries";

export const metadata = { title: "Explore" };

export default function ExplorePage() {
  return (
    <>
      <PageTitle>Explore</PageTitle>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-white/5" />}>
        <Explore />
      </Suspense>
    </>
  );
}

async function Explore() {
  const [stats, tags] = await Promise.all([getStats(), topTags(60)]);
  const max = tags[0]?.n ?? 1;
  return (
    <div className="space-y-8 px-1">
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <Stat label="Photos" value={stats.count.toLocaleString()} />
        <Stat label="Storage used" value={formatBytes(stats.bytes)} />
      </div>

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-medium">
          <Sparkles className="size-4 text-sky-400" /> Tags
        </h2>
        {tags.length ? (
          <div className="flex flex-wrap gap-2">
            {tags.map(({ tag, n }) => (
              <Link
                key={tag}
                href={`/?tag=${encodeURIComponent(tag)}`}
                className="rounded-full bg-white/5 px-3 py-1.5 transition hover:bg-white/15"
                style={{ fontSize: `${0.8 + (n / max) * 0.6}rem` }}
              >
                {tag} <span className="text-neutral-500">{n}</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-neutral-400">
            {aiEnabled()
              ? "No tags yet — new uploads are tagged automatically by Claude."
              : "No tags yet. Add tags on any photo, or set ANTHROPIC_API_KEY to auto-tag uploads with Claude."}
          </p>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/5 p-4">
      <p className="text-sm text-neutral-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
