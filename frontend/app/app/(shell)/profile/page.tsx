import { apiServer } from "@/lib/api/server";
import type { Page, Post, Profile, ReferenceData } from "@/types/api";

import { ProfileView } from "@/features/profile/profile-view";

export default async function OwnProfilePage() {
  const me = await apiServer<Profile>("/profiles/me", { cache: "no-store" });

  const [posts, reference] = await Promise.all([
    apiServer<Page<Post>>(
      `/posts?author_id=${encodeURIComponent(me.id)}&limit=20&offset=0`,
      { cache: "no-store" },
    ),
    apiServer<ReferenceData>("/reference", { next: { revalidate: 3600 } }),
  ]);

  return (
    <ProfileView
      profile={me}
      viewer={me}
      reference={reference}
      posts={posts.items}
      postsCount={posts.total}
    />
  );
}
