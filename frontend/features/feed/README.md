# Feature — Feed

## Purpose
The `/app` page: chronological list of community posts. Top-of-feed composer entry, debounced free-text search, subject chip-row filter + collapsible niveau/région panel, and "afficher plus" pagination. Renders inside the AppShell's `max-w-720` center column — does **not** add its own page padding.

## Public surface
- `<FeedPage initialFeed reference viewerFirstName viewerId>` — main page component (used by `app/app/(shell)/page.tsx`). `viewerFirstName` is accepted for prop stability; the in-feed greeting was dropped per FINDINGS §4 (sidebar already names the page). `viewerId` is forwarded to the empty-state's "Inviter un collègue" stub.
- `<FilterBar value onChange reference>` — horizontal subject chip row (single-select) + "Plus de filtres" collapse hosting `<Select>` for niveau / région. Auto-expands when level/region are already active. Right-edge mask hints horizontal-scroll on overflow.
- `<SearchBar value onChange onRefresh? refreshing? trailing?>` — thin pill input, debounced 300 ms, optional Rafraîchir button + trailing slot (used for the "Effacer les filtres" link).
- `<ActiveFilters reference filters q onRemove* onClearAll>` — pill strip of currently-applied filters (matière / niveau / région / recherche). Each pill has × remove; trailing "Effacer les filtres" link wipes all. Renders `null` when nothing is active.
- `<WelcomeCard firstName fullName>` — first-run, single dismissable welcome panel at the top of the feed. Persistence via `localStorage["pedagogia.welcome.dismissed"]`. Renders `null` until a client-side `useEffect` checks the flag (no SSR flash). Feed-only.
- `<LoadMoreButton loading hasMore onClick>` — pagination CTA (renders `null` when `!hasMore`).
- `<ComposerFab composerId textareaId>` — Phase 1.5.K mobile-only sticky "+ Composer" floating button (bottom-right, above the bottom tab bar). Mounted by `<FeedPage>` and observes `#compose-form` via IntersectionObserver — only shown when the composer card is OUT of view. Tap → smooth-scroll back to the composer + focus its `#compose-body` textarea after a short delay. Hidden at `lg+`. 56 × 56 button (well above 44 px tap target).

(The `<InviteColleagueButton>` previously hosted here moved to `@/components/ui/InviteColleagueModal` in wave 3 so the sidebar can also open the same modal. The feed empty state imports it from the new location.)
- Types: `FeedFilters`, `EMPTY_FILTERS`.

## Dependencies
- `@/components/ui/Select` — used inside `<FilterBar>` for niveau / région (dark-themed, becomes a bottom sheet on mobile).
- `@/features/posts/{compose-form, post-card}` — sibling agent owns these visuals; we render whatever they export.
- `@/lib/api/client` `api()` for refetches (server delivers the initial page).
- `next/navigation` (`useRouter`, `usePathname`, `useSearchParams`) — URL is the source of truth for filters + query.
- `framer-motion` — `AnimatePresence` + `motion.li` with `layout` so filtered-out posts animate cleanly; `motion.div` for the "Plus de filtres" collapse + the invite-colleague modal.
- `lucide-react` — `UserPlus`, `Copy`, `Check`, `Share2`, `X`, `SearchX`, `Sparkles`, `Heart`, `MessageSquare`, `Loader2`, `Search`, `RotateCw`, `SlidersHorizontal`, `ChevronDown`.
- Design tokens: `.chip` + `.chip-select` + `.chip-active` (subject chips), `.chip-filter` + `.chip-remove` (active-filter pills), `.chip-display` (sample-card meta), `.text-h1`/`.text-h2`/`.text-h3` (typography scale), `.form-summary` (error banner), `.input` (search field), `.btn-primary` / `.btn-outline` (invite modal).

## State machine

```
initial mount         ──► seed state from ?subject=&level=&region=&q=, use initialFeed (from server)
filter / q change     ──► loadFirstPage(filters, q) — replaces list, resets hasMore
                          + router.replace(pathname?…) (no scroll, no history bloat)
URL drift (back/fwd)  ──► reconcile local state from useSearchParams, refetch follows
click "Rafraîchir"    ──► loadFirstPage(filters, q) — same path, sets refreshing flag
click "afficher plus" ──► loadNextPage() — appends, offset = posts.length
post created locally  ──► prepend if matches current subject/level filter
```

Race-condition guard: single `fetchSeq` ref shared by both fetchers — stale responses are dropped.

## URL state

Filters and search live in the URL. Shape:
```
/app?subject=<subject_id>&level=<level_id>&region=<region_id>&q=<term>
```
- Source of truth: the URL. Component state is seeded from `useSearchParams()` on mount.
- Writes use `router.replace(...,{ scroll: false })` to avoid one history entry per keystroke.
- Browser back/forward triggers a re-read; a drift check prevents a feedback loop.
- Empty values are omitted from the URL (no `?subject=` noise).

## Conventions / gotchas
- `PAGE_SIZE` is `20` — match backend's default; change in both places if you bump it.
- **Filters apply on change** (filter-as-you-click, Facebook idiom). Search commits after 300 ms debounce.
- Subject filter is **single-select** to match the scalar `?subject=` query param on `GET /posts`. First chip ("Toutes les matières") clears the value. Multi-select is a backend change — don't fake it in the UI without an API update.
- The `/app` page renders inside the AppShell's center column — **do NOT add `max-w-*` or page padding here**, the shell owns spacing.
- Skeleton loader: 3 stubbed `.card` blocks with `animate-pulse`. Plain Tailwind, no extra dep. Shown only when `loading && posts.length === 0`.
- Empty state uses a **sample-card pattern** (FINDINGS §4) — a grayed-out preview "Comment introduire la table de 7 en CE2" by a fake Khadija. `aria-hidden="true"`, not interactive — doubles as a soft tutorial. The empty state also surfaces an **"Inviter un collègue"** CTA (cold-start growth lever from FINDINGS §4).
- Three empty states: `EmptyFeed` (genuinely empty, sample-card + invite CTA), `NoMatch` (filters return zero), `NoSearchMatch` (query returns zero — shows the typed string).
- `?region=` filters by AUTHOR region (backend joins `profiles.region`) — don't add a separate post-region column without a deliberate redesign.
- **Subject scroller horizontal mask**: a CSS `mask-image` gradient on the wrapper fades the right edge ~28 px so users see "there's more, swipe →". When no chips overflow this becomes a harmless 28 px fade past the last chip.
- **Invite-colleague link is frontend-only**: `https://pedagogia.tn/?invite=<viewer_id>`. No `/invite/*` backend route yet — when the backend lands, just wire the modal's "submit" path; the URL shape can stay.

## Phase 1.5.E — feed scope toggle (live)
- A two-pill segmented control (`<ScopeToggle>`) sits between the composer and the search bar: "Tout le fil" (default) vs "Mes contacts".
- State lives in the URL alongside the other filters (`?scope=contacts`). Selecting it routes through the same `loadFirstPage` / `loadNextPage` paths used for filter changes.
- Anon viewers: the backend silently ignores `scope=contacts`, but the toggle still works as a no-op for them — they see the public feed either way.
- Empty state for an authenticated viewer who follows nobody: `<EmptyContacts>` — illustrates the dead-end with two CTAs ("Découvrir les enseignants" → `/app/enseignants`, "Voir tout le fil" → flips scope back to `all`).

## Phase 1.5.K — mobile polish (live)
- `<ComposerFab>` — see "Public surface". Mounted unconditionally by `<FeedPage>`; gates itself via IntersectionObserver + `lg:hidden`.
- The composer container exposes a stable id (`compose-form`) and its body textarea exposes a stable id (`compose-body`). Don't rename these without updating `<ComposerFab>` accordingly.

## Deferred (Phase 1.5+)
Captured here so future agents don't re-derive the call:
- Pull-to-refresh — considered for 1.5.K and deferred to launch-readiness Stage 9 polish. The manual `Rafraîchir` button covers the gap for now.
- Sticky "Nouveaux posts" button when fresh content lands.
- Real-time feed updates.
- Bookmarks tab (Phase 1.5.H).
