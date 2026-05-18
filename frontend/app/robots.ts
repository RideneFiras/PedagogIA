import type { MetadataRoute } from "next";

/* ─────────────────────────────────────────────────────────────────────────────
 * Robots policy. Lives at `/robots.txt`.
 *
 * Allow crawlers on the landing + public post detail; disallow the auth-gated
 * app shell (no value for indexing, and content there is logged-in-only) and
 * the OAuth callback (server-only handler).
 * ────────────────────────────────────────────────────────────────────────── */

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3010";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/app/posts/"],
        disallow: [
          "/auth/",
          "/app/onboarding",
          "/app/profile",
          "/app/profile/",
          "/app/$", // feed root
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
