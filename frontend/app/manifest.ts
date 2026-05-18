import type { MetadataRoute } from "next";

/**
 * Web App Manifest — Phase 1.5.K PWA install support.
 *
 * Next.js wires this file to `/manifest.webmanifest` automatically (no need
 * to reference it from `metadata.manifest`). The route is statically
 * generated at build time.
 *
 * Icon set is intentionally minimal for v1: we reference the existing
 * `/logo.png` (an opaque PNG of the wordmark) at both 192 and 512 sizes.
 * Browsers will scale it as needed. A proper square + maskable icon set
 * (192/512 square + 512 maskable padded variant) is a launch-readiness
 * polish item flagged in NEXT_STEPS Stage 9.
 *
 * `start_url: "/app"` — installed users open straight into the feed. If
 * they're not authenticated, the existing `app/app/layout.tsx` auth gate
 * redirects them to `/`.
 *
 * `display: "standalone"` strips the browser chrome — the app should feel
 * native on the home screen.
 *
 * `theme_color` matches the topbar background (`#162639`, CLAUDE.md §5)
 * so the status bar tint blends with the sticky header on Android.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pedagog'IA — L'assistant IA de l'enseignant tunisien.",
    short_name: "Pedagog'IA",
    description: "La plateforme sociale des enseignants tunisiens.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#162639",
    theme_color: "#162639",
    lang: "fr",
    dir: "ltr",
    categories: ["education", "social", "productivity"],
    icons: [
      // v1: reuse the existing /logo.png at both sizes — browsers + Android
      // home screen will scale it. Proper square + maskable variants are a
      // launch-readiness polish item (Stage 9).
      {
        src: "/logo.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
