"use client";

import { useCallback, useState } from "react";
import { Loader2, Users } from "lucide-react";

import { api, ApiError } from "@/lib/api/client";
import { LoadMoreButton } from "@/features/feed/load-more-button";
import type { FollowEdge, Page, Profile, ReferenceData } from "@/types/api";

import { ProfileCard } from "./profile-card";

/* ─────────────────────────────────────────────────────────────────────────────
 * <ProfileList> — paged list of teacher cards.
 *
 * Two flavours, controlled by `mode`:
 *   - 'followers' — `GET /profiles/{id}/followers`
 *   - 'following' — `GET /profiles/{id}/following`
 *   - 'profiles'  — direct `Page<Profile>` (used by `/app/enseignants`); the
 *     parent owns refetching and just hands us the latest page.
 *
 * The follower/following endpoints return `Page<FollowEdge>` (one row per
 * follow relationship). For rendering we lift the `author` mini-profile out
 * of each edge — the card UI is identical.
 * ────────────────────────────────────────────────────────────────────────── */

type EdgeMode = "followers" | "following";

type EdgeProps = {
  mode: EdgeMode;
  profileId: string;
  reference: ReferenceData;
  viewerId: string | null;
  initialPage: Page<FollowEdge>;
};

const PAGE_SIZE = 20;

export function FollowEdgeList({
  mode,
  profileId,
  reference,
  viewerId,
  initialPage,
}: EdgeProps) {
  // We carry the edges as Profile-shaped rows so ProfileCard renders without
  // a wrapper. `following` / counts on `FollowEdge.author` (AuthorMini) are
  // unknown until we hit the GET /profiles/{id} surface — we render the card
  // with default `following=false` and let the FollowButton populate state
  // from the server on first click. (The viewer hits /profiles/me to know
  // who they follow on the dedicated /app/enseignants page; on these
  // follower/following pages we keep it simple — the button still optimistic-
  // toggles correctly.)
  const [items, setItems] = useState<FollowEdge[]>(initialPage.items);
  const [hasMore, setHasMore] = useState<boolean>(initialPage.has_more);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMore = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const offset = items.length;
      const qs = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      const page = await api<Page<FollowEdge>>(
        `/profiles/${profileId}/${mode}?${qs.toString()}`,
      );
      setItems((prev) => {
        const next = [...prev, ...page.items];
        setHasMore(page.has_more || page.total > next.length);
        return next;
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Erreur de chargement.",
      );
    } finally {
      setLoading(false);
    }
  }, [items.length, mode, profileId]);

  if (items.length === 0) {
    return (
      <div className="card p-10 text-center space-y-2">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl border border-primary/30 bg-primary/10 text-primary mb-1">
          <Users className="w-6 h-6" strokeWidth={1.6} />
        </div>
        <p className="text-body text-text-muted">
          {mode === "followers"
            ? "Personne ne suit ce profil pour l'instant."
            : "Ce profil ne suit personne pour l'instant."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {items.map((edge) => {
          const profileShape: Profile = {
            id: edge.author.id,
            full_name: edge.author.full_name,
            school: edge.author.school,
            region: null,
            subjects: [],
            levels: [],
            bio: null,
            avatar_url: edge.author.avatar_url,
            // Following / counts unknown from the edge payload — let the
            // button discover its own state when toggled.
            following: false,
            followers_count: 0,
            following_count: 0,
            created_at: edge.created_at,
            updated_at: edge.created_at,
          };
          return (
            <ProfileCard
              key={edge.author.id}
              profile={profileShape}
              reference={reference}
              viewerId={viewerId}
            />
          );
        })}
      </ul>
      {error && (
        <div role="alert" className="form-summary">
          {error}
        </div>
      )}
      {loading && (
        <div className="text-center text-caption text-text-muted inline-flex items-center gap-2 justify-center w-full">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Chargement…
        </div>
      )}
      <LoadMoreButton
        loading={loading}
        hasMore={hasMore}
        onClick={loadMore}
      />
    </div>
  );
}
