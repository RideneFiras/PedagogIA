import { Suspense } from "react";

import { apiServer } from "@/lib/api/server";
import type { Page, Post, Profile, ReferenceData } from "@/types/api";

import { FeedPage } from "@/features/feed/feed-page";
import { FeedSkeleton } from "@/features/feed/feed-skeleton";

export default async function Feed() {
  const [feed, reference, profile] = await Promise.all([
    apiServer<Page<Post>>("/posts?limit=20&offset=0", { cache: "no-store" }),
    apiServer<ReferenceData>("/reference", { next: { revalidate: 3600 } }),
    apiServer<Profile>("/profiles/me", { cache: "no-store" }),
  ]);

  const firstName = (profile.full_name.trim().split(/\s+/)[0] ?? "").trim();

  // Suspense boundary is required around any client subtree that calls
  // `useSearchParams` (FeedPage does). Without it, Next.js refuses static
  // rendering and the build emits a warning. The fallback re-uses the same
  // skeleton FeedPage shows during refetch, so the visual is continuous.
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <FeedPage
        initialFeed={feed}
        reference={reference}
        viewerFirstName={firstName}
        viewerFullName={profile.full_name}
        viewerAvatarUrl={profile.avatar_url}
        viewerId={profile.id}
      />
    </Suspense>
  );
}
