"use client";

import { useEffect } from "react";

/**
 * <ServiceWorkerRegister> — mount-once in the root layout. Registers the
 * static service worker at `/sw.js` (scope `/`) on supported browsers.
 *
 * Registration is fire-and-forget — the SW itself handles `skipWaiting` +
 * `clients.claim()` so updates roll out without prompting the user.
 *
 * We intentionally skip registration on `localhost` over HTTP only if the
 * browser itself rejects it; modern Chromes treat `http://localhost` as
 * secure for SW purposes, so dev keeps working.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    // Defer registration until after the page has settled so it doesn't
    // contend with initial paint / hydration.
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Swallow — registration failure shouldn't break the app.
      });
    };
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
    }
  }, []);

  return null;
}
