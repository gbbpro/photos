export function GridSkeleton() {
  const widths = [260, 180, 320, 220, 200, 280, 240, 190, 300, 210, 270, 230];
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-5 w-40 rounded bg-white/5" />
      <div className="flex flex-wrap gap-1">
        {widths.map((w, i) => (
          <div key={i} className="h-[220px] grow rounded-sm bg-white/5" style={{ flexBasis: w }} />
        ))}
      </div>
    </div>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2 px-1">
      <h1 className="text-2xl font-semibold tracking-tight">{children}</h1>
      {sub && <div className="text-sm text-neutral-400">{sub}</div>}
    </div>
  );
}
