import { apiServer } from "@/lib/api/server";
import type { Page, Profile, ReferenceData } from "@/types/api";

import { EnseignantsPage } from "@/features/people/enseignants-page";

export const dynamic = "force-dynamic";

export default async function EnseignantsRoute() {
  // Server-fetch the first page (no query / no filters). Reference data is
  // long-lived — let it cache for an hour. The viewer's own profile is fetched
  // so we know `viewerId` for the FollowButton suppression logic.
  const [initialPage, me, reference] = await Promise.all([
    apiServer<Page<Profile>>("/profiles?limit=20&offset=0", {
      cache: "no-store",
    }),
    apiServer<Profile>("/profiles/me", { cache: "no-store" }),
    apiServer<ReferenceData>("/reference", { next: { revalidate: 3600 } }),
  ]);

  return (
    <EnseignantsPage
      initialPage={initialPage}
      reference={reference}
      viewerId={me.id}
    />
  );
}
