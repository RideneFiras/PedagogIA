# Feature — PWA

## Purpose
Phase 1.5.K — make Pedagog'IA installable as a Progressive Web App and prompt
mobile users to add it to the home screen after they've shown intent (2+ visits).
Mobile-first product (80 % phone traffic per CLAUDE.md §1) means home-screen
parity with Facebook matters.

## Public surface
- `<ServiceWorkerRegister />` — fire-and-forget registration of `/sw.js` at
  scope `/`. Mount once in the root layout.
- `<InstallPrompt />` — bottom-of-viewport banner that listens for the
  `beforeinstallprompt` event and surfaces an "Installer / Plus tard" CTA.
  Renders `null` on iOS Safari (different install flow — v2 polish).

## Data
- `localStorage["pedagogia.session-count"]` — integer, incremented once per
  tab JS-load (guarded by a per-tab `sessionStorage["pedagogia.session-counted"]`
  flag so refreshes don't double-count within the same tab).
- `localStorage["pedagogia.pwa.dismissed"] = "1"` — set on dismiss OR install.
  When present, the banner never re-shows.
- `frontend/app/manifest.ts` — Next.js native MetadataRoute.Manifest, served at
  `/manifest.webmanifest`. Wires up name, icons (currently both 192 + 512 point
  at `/logo.png` for v1 — proper square + maskable icon set is a Stage 9 launch
  polish item).
- `frontend/public/sw.js` — minimal SW. Caches a tiny `/offline.html` shell
  for navigation fallbacks; everything else passes through to the network.
  Skip-waiting + clients.claim on activate.
- `frontend/public/offline.html` — static offline fallback page styled with the
  brand palette (no React).

## Dependencies
- `lucide-react` — `Download`, `X`.
- The root `app/layout.tsx` mounts both components and adds `themeColor` /
  manifest metadata.

## Conventions / gotchas
- **Install trigger heuristic is verbatim:** the banner only appears after the
  user has reached at least **2 distinct sessions** (`MIN_SESSIONS = 2`) AND the
  browser has fired `beforeinstallprompt` AND the app isn't already installed
  AND the user hasn't dismissed the banner before. Don't tighten that without
  a UX reason — it's the lightest "intent" gate we can apply without backend
  signal.
- **Don't cache API responses in the SW.** Feed / likes / comments are dynamic;
  showing stale data is worse than a clear error. Cache scope is the navigation
  fallback ONLY.
- **iOS users see nothing** for v1 — Safari doesn't fire `beforeinstallprompt`.
  A "Tape Partager → Sur l'écran d'accueil" hint is deliberately deferred to
  launch-readiness Stage 9 (NEXT_STEPS).
- **Service worker scope is `/`** — covers the marketing landing AND the
  authenticated app. Be careful not to add response caching in here without
  thinking about both surfaces.
- The CTA buttons + close button are sized ≥ 44 px (CLAUDE.md §1 mobile rule).
- Background sync / offline post queue are explicitly Phase 2 polish — don't
  add a write queue here without re-reading ROADMAP.
