"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { FollowButton } from "@/components/ui/FollowButton";
import type { Profile, ReferenceData } from "@/types/api";

/* ─────────────────────────────────────────────────────────────────────────────
 * <ProfileCard> — one teacher row in any list surface.
 *
 * Used by:
 *   - /app/enseignants (people-search results)
 *   - /app/profile/[id]/followers
 *   - /app/profile/[id]/following
 *
 * Layout (mobile-first): avatar · name + school + subject chips, follow
 * button as a separate row below on narrow widths, inline on the right at sm+.
 * ────────────────────────────────────────────────────────────────────────── */

type Props = {
  profile: Profile;
  reference: ReferenceData;
  viewerId: string | null;
  /** Notified when the follow toggle updates — parents can refresh the count. */
  onFollowChange?: (next: {
    profileId: string;
    following: boolean;
    followers_count: number;
  }) => void;
};

export function ProfileCard({
  profile,
  reference,
  viewerId,
  onFollowChange,
}: Props) {
  const regionLabel =
    profile.region != null
      ? (reference.regions.find((r) => r.id === profile.region)?.label ?? null)
      : null;

  const subjectLabels = profile.subjects
    .map((id) => reference.subjects.find((s) => s.id === id)?.label)
    .filter((label): label is string => Boolean(label))
    .slice(0, 3);

  return (
    <li className="card card-interactive p-4 sm:p-5">
      <div className="flex items-start gap-3 sm:gap-4">
        <Link
          href={`/app/profile/${profile.id}`}
          className="shrink-0"
          aria-label={`Voir le profil de ${profile.full_name}`}
        >
          <Avatar profile={profile} size={56} textClassName="text-lg" />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
            <div className="min-w-0">
              <Link
                href={`/app/profile/${profile.id}`}
                className="text-h3 text-white hover:text-primary transition-colors truncate block"
              >
                {profile.full_name}
              </Link>
              {(profile.school || regionLabel) && (
                <p className="text-caption text-text-muted mt-1 flex items-center gap-1.5 truncate">
                  {regionLabel && <MapPin size={13} aria-hidden="true" />}
                  <span className="truncate">
                    {[profile.school, regionLabel].filter(Boolean).join(" · ")}
                  </span>
                </p>
              )}
            </div>

            {/* Follow button — full-width below on narrow viewports, inline on sm+ */}
            <div className="shrink-0 w-full sm:w-auto mt-2 sm:mt-0">
              <FollowButton
                profileId={profile.id}
                viewerId={viewerId}
                initialFollowing={profile.following ?? false}
                initialFollowersCount={profile.followers_count ?? 0}
                size="sm"
                onChange={(s) =>
                  onFollowChange?.({
                    profileId: profile.id,
                    following: s.following,
                    followers_count: s.followers_count,
                  })
                }
                className="w-full sm:w-auto"
              />
            </div>
          </div>

          {subjectLabels.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {subjectLabels.map((label) => (
                <span key={label} className="chip chip-display text-[11px]">
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
