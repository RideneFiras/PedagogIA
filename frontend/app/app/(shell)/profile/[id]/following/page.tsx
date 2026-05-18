import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { apiServer } from "@/lib/api/server";
import { ApiError } from "@/lib/api/errors";
import type { FollowEdge, Page, Profile, ReferenceData } from "@/types/api";

import { FollowEdgeList } from "@/features/people/profile-list";

type RouteParams = { params: { id: string } };

export const dynamic = "force-dynamic";

export default async function FollowingRoute({ params }: RouteParams) {
  const { id } = params;

  let target: Profile;
  let me: Profile;
  let initialPage: Page<FollowEdge>;
  let reference: ReferenceData;
  try {
    [target, me, initialPage, reference] = await Promise.all([
      apiServer<Profile>(`/profiles/${id}`, { cache: "no-store" }),
      apiServer<Profile>("/profiles/me", { cache: "no-store" }),
      apiServer<Page<FollowEdge>>(
        `/profiles/${id}/following?limit=20&offset=0`,
        { cache: "no-store" },
      ),
      apiServer<ReferenceData>("/reference", { next: { revalidate: 3600 } }),
    ]);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <div className="max-w-2xl mx-auto px-0 sm:px-4 md:px-6 lg:px-8 pt-4 sm:pt-8 pb-20 space-y-5">
      <header className="px-5 sm:px-0 space-y-2">
        <Link
          href={`/app/profile/${target.id}`}
          className="inline-flex items-center gap-1.5 text-caption text-text-muted hover:text-white"
        >
          <ChevronLeft size={14} aria-hidden="true" />
          Retour au profil
        </Link>
        <h1 className="text-h1 text-white">
          Abonnements de {target.full_name}
        </h1>
        <p className="text-body text-text-muted">
          {target.full_name} suit{" "}
          {initialPage.total === 1
            ? "1 personne"
            : `${initialPage.total} personnes`}
          .
        </p>
      </header>

      <div className="px-5 sm:px-0">
        <FollowEdgeList
          mode="following"
          profileId={target.id}
          reference={reference}
          viewerId={me.id}
          initialPage={initialPage}
        />
      </div>
    </div>
  );
}
