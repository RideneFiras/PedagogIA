"use client";

import { useState } from "react";
import { Check, Loader2, UserPlus, UserMinus } from "lucide-react";

import { api, ApiError } from "@/lib/api/client";
import type { FollowToggleResponse } from "@/types/api";

/* ─────────────────────────────────────────────────────────────────────────────
 * <FollowButton> — Phase 1.5.E.
 *
 * Single source of truth for the follow / unfollow toggle. Used on:
 *   - Public profile hero
 *   - Followers / following list rows
 *   - People-search cards
 *   - (Optional) small variant on post-card author chip — currently OFF, see
 *     the README hand-off note.
 *
 * Visual contract:
 *   - Not following → outlined pill with `UserPlus` icon + "Suivre"
 *   - Following     → filled pill with `Check` icon + "Suivi(e)", flips to
 *                     `UserMinus` + "Ne plus suivre" on hover (Facebook idiom).
 *   - Loading       → spinner inline, button disabled.
 *   - Anon viewer   → outlined disabled stub with French title (no popup yet —
 *                     the sign-up overlay is owned by 1.5.A).
 *
 * Optimistic toggle: flip state immediately on click, POST/DELETE in the
 * background, roll back on failure with a quiet inline error.
 *
 * Renders nothing when `profileId === viewerId` (no self-follow button).
 * ────────────────────────────────────────────────────────────────────────── */

type Props = {
  profileId: string;
  /** Viewer's id — used to suppress the button on the viewer's own profile.
   *  Pass `null` for anon viewers; the button renders disabled in that case. */
  viewerId: string | null;
  initialFollowing: boolean;
  initialFollowersCount?: number;
  /** Notified on every successful toggle so parents can refresh counts. */
  onChange?: (state: { following: boolean; followers_count: number }) => void;
  size?: "sm" | "md";
  /** Extra Tailwind classes — appended to the button. */
  className?: string;
};

export function FollowButton({
  profileId,
  viewerId,
  initialFollowing,
  initialFollowersCount,
  onChange,
  size = "md",
  className = "",
}: Props) {
  const [following, setFollowing] = useState(initialFollowing);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);
  const [followersCount, setFollowersCount] = useState(
    initialFollowersCount ?? 0,
  );

  // Hide on the viewer's own profile — there's no self-follow.
  if (viewerId && profileId === viewerId) return null;

  const isAnon = viewerId === null;
  const isFollowing = following;

  const baseClasses =
    size === "sm"
      ? "inline-flex items-center justify-center gap-1.5 px-3 h-8 text-[13px] rounded-full"
      : "inline-flex items-center justify-center gap-2 px-4 h-10 text-sm rounded-full min-h-[40px]";

  // Outlined when not following; filled (primary tint) when following.
  // Hover when following swaps to a red-leaning warning tint to signal the
  // "ne plus suivre" destructive intent, without going full red — keeps the
  // Facebook calm-but-clear pattern.
  const stateClasses = isFollowing
    ? hovered
      ? "bg-white/[0.06] border border-white/25 text-white"
      : "bg-primary/15 border border-primary/40 text-primary"
    : "bg-transparent border border-white/25 text-text hover:text-white hover:border-white/50";

  const disabledClasses =
    isAnon || loading
      ? "opacity-60 cursor-not-allowed"
      : "transition-all cursor-pointer";

  const onClick = async () => {
    if (isAnon || loading) return;
    setError(null);
    const next = !following;
    // Optimistic flip — both state and the count tick, so the visible
    // "N abonnés" stat in the parent refreshes immediately without waiting
    // for the network round-trip.
    const prevFollowing = following;
    const prevCount = followersCount;
    setFollowing(next);
    setFollowersCount((c) => c + (next ? 1 : -1));
    setLoading(true);
    try {
      const res = await api<FollowToggleResponse>(
        `/profiles/${profileId}/follow`,
        { method: next ? "POST" : "DELETE", auth: true },
      );
      // Reconcile with server truth (counts may have shifted due to a
      // concurrent follower; the server number wins).
      setFollowing(res.following);
      setFollowersCount(res.followers_count);
      onChange?.({
        following: res.following,
        followers_count: res.followers_count,
      });
    } catch (err) {
      // Roll back on error.
      setFollowing(prevFollowing);
      setFollowersCount(prevCount);
      setError(
        err instanceof ApiError
          ? err.message
          : "Impossible de mettre à jour le suivi. Réessaie.",
      );
    } finally {
      setLoading(false);
    }
  };

  const label = isFollowing
    ? hovered
      ? "Ne plus suivre"
      : "Suivi(e)"
    : "Suivre";

  const Icon = loading
    ? Loader2
    : isFollowing
      ? hovered
        ? UserMinus
        : Check
      : UserPlus;

  return (
    <span className="inline-flex flex-col items-stretch min-w-0">
      <button
        type="button"
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        disabled={isAnon || loading}
        aria-pressed={isFollowing}
        aria-label={isFollowing ? "Ne plus suivre" : "Suivre"}
        title={
          isAnon
            ? "Connecte-toi pour suivre"
            : isFollowing
              ? "Tu suis déjà cette personne. Clique pour ne plus suivre."
              : "Suivre cette personne"
        }
        className={`${baseClasses} ${stateClasses} ${disabledClasses} font-medium ${className}`}
      >
        <Icon
          size={size === "sm" ? 14 : 16}
          className={loading ? "animate-spin" : ""}
          aria-hidden="true"
          strokeWidth={1.8}
        />
        <span className="whitespace-nowrap">{label}</span>
      </button>
      {error && (
        <span
          role="alert"
          className="mt-1 text-[12px] text-red-300/90 px-1"
        >
          {error}
        </span>
      )}
    </span>
  );
}
