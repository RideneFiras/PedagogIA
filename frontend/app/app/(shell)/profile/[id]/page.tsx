import { notFound } from "next/navigation";

import { apiServer } from "@/lib/api/server";
import { ApiError } from "@/lib/api/errors";
import type { Page, Post, Profile, ReferenceData } from "@/types/api";

import { ProfileView } from "@/features/profile/profile-view";

type RouteParams = { params: { id: string } };

export default async function TeacherProfilePage({ params }: RouteParams) {
  const { id } = params;

  let target: Profile;
  let me: Profile;
  let posts: Page<Post>;
  let reference: ReferenceData;

  try {
    [target, me, posts, reference] = await Promise.all([
      apiServer<Profile>(`/profiles/${id}`, { cache: "no-store" }),
      apiServer<Profile>("/profiles/me", { cache: "no-store" }),
      apiServer<Page<Post>>(
        `/posts?author_id=${encodeURIComponent(id)}&limit=20&offset=0`,
        { cache: "no-store" },
      ),
      apiServer<ReferenceData>("/reference", { next: { revalidate: 3600 } }),
    ]);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <ProfileView
      profile={target}
      viewer={me}
      reference={reference}
      posts={posts.items}
      postsCount={posts.total}
    />
  );
}
