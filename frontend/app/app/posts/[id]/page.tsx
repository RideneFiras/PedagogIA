import type { Metadata } from "next";

import { apiServer, apiServerOrNull } from "@/lib/api/server";
import { ApiError } from "@/lib/api/errors";
import type { Comment, Page, Post, Profile, ReferenceData } from "@/types/api";

import {
  PostDetail,
  PostDetailError,
  PostDetailNotFound,
} from "@/features/posts/post-detail";

type RouteParams = { params: { id: string } };

/* ─────────────────────────────────────────────────────────────────────────────
 * Public post detail.
 *
 * Lives OUTSIDE the (shell) route group so anonymous viewers can read posts
 * without being redirected to the landing. The page renders its own slim top
 * bar; the authenticated app shell is intentionally absent here so a shared
 * link looks like a Facebook public-page (no sidebar / bottom tab bar).
 *
 * `GET /posts/{id}` is optional-auth (CLAUDE.md §6), so we forward the
 * cookies-derived bearer when present and let the backend handle anon reads.
 * ────────────────────────────────────────────────────────────────────────── */

async function fetchPostAndComments(id: string): Promise<{
  post: Post;
  comments: Page<Comment>;
} | null> {
  try {
    const [post, comments] = await Promise.all([
      apiServer<Post>(`/posts/${id}`, { cache: "no-store" }),
      apiServer<Page<Comment>>(`/posts/${id}/comments?limit=50&offset=0`, {
        cache: "no-store",
      }),
    ]);
    return { post, comments };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

// Fallback OG image — per-post images land in 1.5.G (image attachments).
// The logo is a 1600x522 wordmark; rendering it inside the 1200x630 OG slot
// means the social preview will letterbox the wordmark on a dark band. That
// reads cleanly enough as a brand stamp; once posts carry their own images
// (1.5.G), `openGraph.images` flips to the post attachment.
const OG_FALLBACK_IMAGE = {
  url: "/logo.png",
  width: 1200,
  height: 630,
  alt: "Pedagog'IA — L'assistant IA de l'enseignant tunisien.",
};

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { id } = params;
  try {
    const post = await apiServer<Post>(`/posts/${id}`, { cache: "no-store" });
    const title = `${post.title} — Pedagog'IA`;
    const description = (post.body || "").trim().slice(0, 160);
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "article",
        authors: [post.author.full_name],
        siteName: "Pedagog'IA",
        locale: "fr_TN",
        images: [OG_FALLBACK_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [OG_FALLBACK_IMAGE.url],
      },
    };
  } catch {
    // Fallback metadata — keeps social previews from showing the raw URL.
    return {
      title: "Publication — Pedagog'IA",
      description: "L'assistant IA de l'enseignant tunisien.",
      openGraph: {
        title: "Publication — Pedagog'IA",
        description: "L'assistant IA de l'enseignant tunisien.",
        siteName: "Pedagog'IA",
        locale: "fr_TN",
        images: [OG_FALLBACK_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: "Publication — Pedagog'IA",
        description: "L'assistant IA de l'enseignant tunisien.",
        images: [OG_FALLBACK_IMAGE.url],
      },
    };
  }
}

export default async function PostDetailPage({ params }: RouteParams) {
  const { id } = params;

  // Reference data + viewer profile are best-effort: anon viewers must see the
  // post even if the profile call fails (which it will — they have no profile).
  const referencePromise = apiServer<ReferenceData>("/reference", {
    next: { revalidate: 3600 },
  });
  const viewerPromise = apiServerOrNull<Profile>("/profiles/me", {
    cache: "no-store",
  });

  let postBundle: Awaited<ReturnType<typeof fetchPostAndComments>>;
  let reference: ReferenceData | null = null;
  let viewer: Profile | null = null;

  try {
    [postBundle, reference, viewer] = await Promise.all([
      fetchPostAndComments(id),
      referencePromise,
      viewerPromise,
    ]);
  } catch (err) {
    // Reference fetch failed or unexpected upstream failure — render the
    // friendly error state instead of bubbling to Next's dev overlay.
    // Try one more time to derive viewer for the slim top bar.
    let viewerFallback: Profile | null = null;
    try {
      viewerFallback = await viewerPromise;
    } catch {
      viewerFallback = null;
    }
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.error("[posts/[id]] unexpected fetch failure", err);
    }
    return <PostDetailError viewer={viewerFallback} />;
  }

  if (!postBundle) {
    return <PostDetailNotFound viewer={viewer} />;
  }

  // Reference shouldn't actually be null here (Promise.all would've thrown),
  // but TypeScript wants the guard.
  if (!reference) {
    return <PostDetailError viewer={viewer} />;
  }

  return (
    <PostDetail
      initialPost={postBundle.post}
      initialComments={postBundle.comments}
      reference={reference}
      viewer={viewer}
    />
  );
}
