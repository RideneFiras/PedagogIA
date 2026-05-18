import type { MetadataRoute } from "next";

import { env } from "@/lib/env";
import type { Page, Post } from "@/types/api";

/* ─────────────────────────────────────────────────────────────────────────────
 * Dynamic sitemap. Lives at `/sitemap.xml`.
 *
 * Decision: Next.js native `app/sitemap.ts` over the `next-sitemap` npm
 * package. Reasons:
 *  - Single file, no postbuild step, no new dependency to maintain.
 *  - Post URLs need to come from the API at request time (the build server
 *    has no knowledge of which posts exist). `next-sitemap` would need a
 *    runtime hook anyway, and we'd still write the same fetch code.
 *  - Native sitemap is revalidated automatically (Next handles it as a
 *    route), so updates flow without rebuilds.
 *
 * We include:
 *  - `/`                  — landing
 *  - `/app/posts/{id}`    — public post detail (anon-readable, per 1.5.A)
 *
 * We exclude:
 *  - `/auth/callback`     — server-only OAuth handler
 *  - `/app/**` (other)    — auth-gated; not useful for crawlers
 *
 * Site origin comes from `NEXT_PUBLIC_SITE_URL`; defaults to
 * `http://localhost:3010` so local builds don't crash.
 * ────────────────────────────────────────────────────────────────────────── */

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3010";

// Cap to keep the sitemap document under Google's 50k-URL / 50 MB limits with
// plenty of headroom while the platform grows. Lift this once we cross a few
// thousand public posts and start segmenting per-month.
const MAX_POSTS_IN_SITEMAP = 1000;

async function fetchPublicPostUrls(): Promise<
  Array<{ id: string; updatedAt: string }>
> {
  try {
    const res = await fetch(
      `${env.API_URL}/posts?limit=${MAX_POSTS_IN_SITEMAP}&offset=0`,
      {
        // Cache the sitemap for an hour — fresh enough for crawlers, light on
        // the backend. The route itself is rebuilt on demand.
        next: { revalidate: 3600 },
      },
    );
    if (!res.ok) return [];
    const page = (await res.json()) as Page<Post>;
    return page.items.map((p) => ({
      id: p.id,
      updatedAt: p.updated_at || p.created_at,
    }));
  } catch {
    // Never block the sitemap from rendering on backend failure — return the
    // static routes alone. The next regeneration cycle will pick up posts.
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await fetchPublicPostUrls();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1.0,
    },
  ];

  const postEntries: MetadataRoute.Sitemap = posts.map((p) => ({
    url: `${SITE_URL}/app/posts/${p.id}`,
    lastModified: new Date(p.updatedAt),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticEntries, ...postEntries];
}
