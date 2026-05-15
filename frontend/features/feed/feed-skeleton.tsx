/* ─────────────────────────────────────────────────────────────────────────────
 * <FeedSkeleton> — 3 stubbed cards with `animate-pulse`. Plain Tailwind, no extra dep.
 * Shape mirrors the rough PostCard layout (avatar + 2 meta lines, title, 2 body
 * lines, actions row) so the layout shift on real data is minimal.
 *
 * Used both inline by <FeedPage> during refetch and as the <Suspense> fallback
 * around the feed route (useSearchParams requires a Suspense boundary for
 * static-rendering safety).
 * ────────────────────────────────────────────────────────────────────────── */
export function FeedSkeleton() {
  return (
    <ul className="space-y-4" aria-busy="true" aria-label="Chargement du fil">
      {[0, 1, 2].map((i) => (
        <li key={i} className="card p-5 animate-pulse">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-white/10" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-32 rounded bg-white/10" />
              <div className="h-2.5 w-20 rounded bg-white/5" />
            </div>
          </div>
          <div className="h-4 w-3/4 rounded bg-white/10 mb-3" />
          <div className="space-y-2 mb-5">
            <div className="h-3 w-full rounded bg-white/5" />
            <div className="h-3 w-5/6 rounded bg-white/5" />
          </div>
          <div className="flex items-center gap-6">
            <div className="h-3 w-12 rounded bg-white/5" />
            <div className="h-3 w-12 rounded bg-white/5" />
            <div className="h-3 w-12 rounded bg-white/5" />
          </div>
        </li>
      ))}
    </ul>
  );
}
