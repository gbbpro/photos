export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#logo-g)" />
      <circle cx="32" cy="32" r="16" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="M32 16a16 16 0 0 1 0 32z" fill="#fff" />
    </svg>
  );
}
