/* Pedagog'IA — minimal service worker (Phase 1.5.K).
 *
 * Goals (v1):
 *   - Enable PWA install (browsers require a registered SW to qualify).
 *   - Provide an offline fallback for the *shell* — a tiny "tu es hors-ligne"
 *     page so the app doesn't show a raw Chrome dinosaur.
 *   - Take over immediately on update so a redeploy reaches users fast.
 *
 * Anti-goals (v2):
 *   - We do NOT cache API responses — the feed is dynamic, stale comments
 *     and likes would be worse than a network error.
 *   - We do NOT cache `_next/` static chunks aggressively here — Next.js's
 *     fingerprinted output is already served with `immutable` cache headers.
 *   - We do NOT implement background sync / offline post queue — Phase 2.
 *
 * Scope: registered at "/" so it covers the whole app.
 */

const CACHE_VERSION = "pedagogia-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.add(OFFLINE_URL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Drop old caches so updates take effect immediately.
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;

  // Only handle top-level navigations — everything else (assets, API calls)
  // goes straight to the network. This keeps the SW out of the way of the
  // dynamic Supabase / FastAPI requests.
  if (req.mode !== "navigate") return;

  event.respondWith(
    (async () => {
      try {
        return await fetch(req);
      } catch {
        const cache = await caches.open(CACHE_VERSION);
        const offline = await cache.match(OFFLINE_URL);
        return offline ?? new Response("Offline", { status: 503 });
      }
    })(),
  );
});
