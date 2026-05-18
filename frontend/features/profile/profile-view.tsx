"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  GraduationCap,
  MapPin,
  Pencil,
} from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { FollowButton } from "@/components/ui/FollowButton";
import { listBookmarks } from "@/lib/api/client";
import { avatarGradient } from "@/lib/utils/avatar";
import type { Post, Profile, ReferenceData } from "@/types/api";

import { MessageButton } from "@/features/messages/message-button";
import { PostCard } from "@/features/posts/post-card";

type Props = {
  profile: Profile;
  viewer: Profile;
  reference: ReferenceData;
  posts: Post[];
  /** Total post count from the backend pagination, when available. */
  postsCount?: number;
};

type Tab = "publications" | "about" | "bookmarks";

const BOOKMARKS_PAGE_SIZE = 20;

const MONTHS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

function formatJoined(iso: string | undefined | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
}

function firstName(full: string): string {
  const parts = full.trim().split(/\s+/);
  return parts[0] ?? full;
}

/**
 * Banner gradient — reuses `avatarGradient(seed)` to keep per-user color
 * consistency, but rotates the angle + adds a translucent stop so the
 * banner and the overlapping avatar don't read as the exact same swatch.
 */
function bannerGradient(seed: string): string {
  const base = avatarGradient(seed);
  // Replace the avatar's "135deg" with a wider, flatter "100deg" sweep,
  // then layer the navy bg at the bottom for depth. Keeps stops identical.
  const rotated = base.replace("135deg", "100deg");
  return `${rotated}, linear-gradient(180deg, rgba(0,0,0,0) 60%, rgba(22,38,57,0.35) 100%)`;
}

export function ProfileView({
  profile,
  viewer,
  reference,
  posts: initialPosts,
  postsCount,
}: Props) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [tab, setTab] = useState<Tab>("publications");
  // Phase 1.5.E — followers/following counters are surfaced in the stats row
  // and we want them to react to the FollowButton toggle without a refetch.
  // Seeded from the server `profile` payload; the toggle's onChange feeds
  // the followers count back, and following_count is only mutated when the
  // viewer is looking at their own profile (irrelevant here — the button
  // hides on own profile).
  const [followersCount, setFollowersCount] = useState<number>(
    profile.followers_count ?? 0,
  );
  const followingCount = profile.following_count ?? 0;

  const isOwn = profile.id === viewer.id;
  const who = firstName(profile.full_name);

  const regionLabel = useMemo(() => {
    if (!profile.region) return null;
    return reference.regions.find((r) => r.id === profile.region)?.label ?? null;
  }, [profile.region, reference.regions]);

  const subjectLabels = useMemo(
    () =>
      profile.subjects
        .map((id) => reference.subjects.find((s) => s.id === id)?.label)
        .filter((label): label is string => Boolean(label)),
    [profile.subjects, reference.subjects],
  );

  const levelLabels = useMemo(
    () =>
      profile.levels
        .map((id) => reference.levels.find((l) => l.id === id)?.label)
        .filter((label): label is string => Boolean(label)),
    [profile.levels, reference.levels],
  );

  const subjectMap = useMemo(
    () => new Map(reference.subjects.map((s) => [s.id, s.label])),
    [reference.subjects],
  );
  const levelMap = useMemo(
    () => new Map(reference.levels.map((l) => [l.id, l.label])),
    [reference.levels],
  );

  const onPostUpdated = (updated: Post) => {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  /* Bookmarks — own-profile only (Phase 1.5.H) ----------------------------
   * Fetched lazily the first time the "Mes ressources" tab is activated so
   * a viewer who never opens it pays nothing. Pagination is "Voir plus"
   * (Facebook idiom, mirrors the reactors modal), not infinite scroll.
   */
  const [bookmarks, setBookmarks] = useState<Post[]>([]);
  const [bookmarksTotal, setBookmarksTotal] = useState(0);
  const [bookmarksHasMore, setBookmarksHasMore] = useState(false);
  const [bookmarksOffset, setBookmarksOffset] = useState(0);
  const [bookmarksLoading, setBookmarksLoading] = useState(false);
  const [bookmarksError, setBookmarksError] = useState<string | null>(null);
  const bookmarksLoadedRef = useRef(false);

  const loadBookmarksPage = useCallback(
    async (offset: number, append: boolean) => {
      setBookmarksLoading(true);
      setBookmarksError(null);
      try {
        const page = await listBookmarks({
          limit: BOOKMARKS_PAGE_SIZE,
          offset,
        });
        setBookmarks((prev) => (append ? [...prev, ...page.items] : page.items));
        setBookmarksTotal(page.total);
        setBookmarksHasMore(page.has_more);
        setBookmarksOffset(offset + page.items.length);
      } catch {
        setBookmarksError(
          "Impossible de charger tes ressources pour l'instant. Réessaie.",
        );
      } finally {
        setBookmarksLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (tab !== "bookmarks") return;
    if (!isOwn) return;
    if (bookmarksLoadedRef.current) return;
    bookmarksLoadedRef.current = true;
    void loadBookmarksPage(0, false);
  }, [tab, isOwn, loadBookmarksPage]);

  // Optimistic / silent removal: when a bookmarked post is un-bookmarked from
  // the card itself, drop it from the list so the tab reflects intent.
  const onBookmarkedPostUpdated = (updated: Post) => {
    if (updated.bookmarked_by_me === false) {
      setBookmarks((prev) => prev.filter((p) => p.id !== updated.id));
      setBookmarksTotal((t) => Math.max(0, t - 1));
      return;
    }
    setBookmarks((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p)),
    );
  };

  const count = postsCount ?? posts.length;
  const joinedLabel = formatJoined(profile.created_at);
  const publicationsLabel = isOwn
    ? "Tes publications"
    : `Publications de ${who}`;

  return (
    <div className="glow-bg">
      <div className="max-w-3xl mx-auto px-0 sm:px-4 md:px-6 lg:px-8 pt-0 sm:pt-8 md:pt-12 pb-20">
        {/* ──────────────────────────────────────────────────────────────
            Hero — banner (gradient seeded by user id) + avatar + name/school + actions
            ────────────────────────────────────────────────────────── */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="card overflow-hidden p-0 sm:rounded-2xl rounded-none border-x-0 sm:border-x"
        >
          {/* Banner — ~100px mobile, ~160px desktop. Gradient seeded by user id. */}
          <div
            aria-hidden
            className="relative h-[100px] sm:h-40 w-full"
            style={{ background: bannerGradient(profile.id) }}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at 80% 10%, rgba(255,255,255,0.16) 0%, transparent 55%)",
              }}
            />
          </div>

          {/* Identity row — avatar overlaps the banner bottom (Facebook pattern). */}
          <div className="px-5 sm:px-8 pb-6 -mt-10 sm:-mt-14">
            <div className="flex items-end justify-between gap-3 flex-wrap">
              <div className="flex items-end gap-4 min-w-0">
                {/* Avatar — 80px mobile, 96px desktop. 4px bg-coloured ring carves
                    a clean shape against the banner. <Avatar> prefers the
                    uploaded photo and falls back to gradient + initials when
                    avatar_url is null (Phase 1.5.B). */}
                <div className="ring-4 ring-bg rounded-full shrink-0 sm:hidden">
                  <Avatar
                    profile={profile}
                    size={80}
                    textClassName="text-2xl"
                    ariaHidden={false}
                  />
                </div>
                <div className="ring-4 ring-bg rounded-full shrink-0 hidden sm:block">
                  <Avatar
                    profile={profile}
                    size={96}
                    textClassName="text-3xl"
                    ariaHidden={false}
                  />
                </div>
                <div className="min-w-0 pb-1">
                  <h1 className="text-h1 text-white truncate">
                    {profile.full_name}
                  </h1>
                  {(profile.school || regionLabel) && (
                    <p className="text-caption text-text-muted mt-1 flex items-center gap-1.5 truncate">
                      {regionLabel && <MapPin size={14} aria-hidden="true" />}
                      <span className="truncate">
                        {[profile.school, regionLabel]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Actions — stack to full width below the identity row on mobile.
                  Own: edit. Public: disabled Suivre + Message stubs (Phase 1.5). */}
              <div className="flex items-center gap-2 pb-1 shrink-0 w-full sm:w-auto">
                {isOwn ? (
                  <Link
                    href="/app/profile/edit"
                    className="btn-outline text-sm w-full sm:w-auto justify-center"
                  >
                    <Pencil size={14} aria-hidden="true" />
                    Modifier mon profil
                  </Link>
                ) : (
                  <>
                    {/* Phase 1.5.E — real follow toggle (was a stub). Sized
                       to align with the existing btn-outline cousin (Message
                       stub) so the action row reads as a single cluster. */}
                    <FollowButton
                      profileId={profile.id}
                      viewerId={viewer.id}
                      initialFollowing={profile.following ?? false}
                      initialFollowersCount={profile.followers_count ?? 0}
                      onChange={(s) => setFollowersCount(s.followers_count)}
                      size="md"
                      className="flex-1 sm:flex-none"
                    />
                    {/* Phase 1.5.I — real DMs button. Idempotently opens
                       or creates the 1-to-1 conversation and navigates to
                       /app/messages/{id}. */}
                    <MessageButton
                      otherId={profile.id}
                      className="flex-1 sm:flex-none"
                    />
                  </>
                )}
              </div>
            </div>

            {/* Stats row — text-only micro-stats. Phase 1.5.E added clickable
                follower / following counts. The counts navigate to dedicated
                routes (Facebook idiom) — keeping the hero compact while
                surfacing the social graph at a tap-distance. */}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-text-muted">
              <span>
                <strong className="text-white font-semibold">{count}</strong>{" "}
                {count === 1 ? "publication" : "publications"}
              </span>
              <span aria-hidden className="text-text-muted/50">·</span>
              <Link
                href={`/app/profile/${profile.id}/followers`}
                className="hover:text-white transition-colors"
              >
                <strong className="text-white font-semibold">
                  {followersCount}
                </strong>{" "}
                {followersCount === 1 ? "abonné" : "abonnés"}
              </Link>
              <span aria-hidden className="text-text-muted/50">·</span>
              <Link
                href={`/app/profile/${profile.id}/following`}
                className="hover:text-white transition-colors"
              >
                <strong className="text-white font-semibold">
                  {followingCount}
                </strong>{" "}
                {followingCount === 1 ? "abonnement" : "abonnements"}
              </Link>
              {joinedLabel && (
                <>
                  <span aria-hidden className="text-text-muted/50">·</span>
                  <span>Membre depuis {joinedLabel}</span>
                </>
              )}
            </div>
          </div>
        </motion.section>

        {/* ──────────────────────────────────────────────────────────────
            Tabs — Publications (default) + À propos. Tab state is local;
            no URL routing in v1 (FINDINGS §6).
            ────────────────────────────────────────────────────────── */}
        <div
          role="tablist"
          aria-label="Sections du profil"
          className="mt-6 px-5 sm:px-0 flex items-center border-b border-border"
        >
          <TabButton
            label="Publications"
            badge={count > 0 ? count : undefined}
            active={tab === "publications"}
            onClick={() => setTab("publications")}
            controls="panel-publications"
          />
          <TabButton
            label="À propos"
            active={tab === "about"}
            onClick={() => setTab("about")}
            controls="panel-about"
          />
          {/* Phase 1.5.H — "Mes ressources" tab. Own-profile only: the
              bookmarks list is private and bound to `auth.uid()` server-side,
              so even if a non-owner forced the tab on they'd just hit a
              caller-scoped endpoint with their own bookmarks. Hiding the tab
              keeps the public profile rhythm clean. */}
          {isOwn && (
            <TabButton
              label="Mes ressources"
              badge={bookmarksTotal > 0 ? bookmarksTotal : undefined}
              active={tab === "bookmarks"}
              onClick={() => setTab("bookmarks")}
              controls="panel-bookmarks"
            />
          )}
        </div>

        {/* ──────────────────────────────────────────────────────────────
            Panels
            ────────────────────────────────────────────────────────── */}
        <div className="mt-6 px-5 sm:px-0">
          {tab === "publications" && (
            <section
              role="tabpanel"
              id="panel-publications"
              aria-labelledby="tab-publications"
            >
              <h2 className="sr-only">{publicationsLabel}</h2>
              {posts.length === 0 ? (
                <div className="card p-8 text-center space-y-3">
                  <p className="text-body text-text">
                    {isOwn
                      ? "Tu n'as encore rien publié. Lance-toi !"
                      : `${who} n'a encore rien publié.`}
                  </p>
                  {isOwn && (
                    <Link
                      href="/app"
                      className="btn-primary inline-flex"
                    >
                      Publier ma première fiche
                    </Link>
                  )}
                </div>
              ) : (
                <ul className="space-y-4">
                  {posts.map((post, i) => (
                    <motion.li
                      key={post.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.45,
                        delay: Math.min(i * 0.04, 0.24),
                      }}
                    >
                      <PostCard
                        post={post}
                        subjectMap={subjectMap}
                        levelMap={levelMap}
                        onUpdate={onPostUpdated}
                      />
                    </motion.li>
                  ))}
                </ul>
              )}
            </section>
          )}
          {tab === "about" && (
            <section
              role="tabpanel"
              id="panel-about"
              aria-labelledby="tab-about"
              className="space-y-6"
            >
              {/* Bio */}
              <div className="card p-6">
                <h3 className="text-h3 text-white mb-3">À propos</h3>
                {profile.bio ? (
                  <p className="text-body-lg text-text leading-relaxed whitespace-pre-wrap">
                    {profile.bio}
                  </p>
                ) : isOwn ? (
                  <p className="text-body text-text-muted">
                    Ajoute une bio depuis{" "}
                    <Link
                      href="/app/profile/edit"
                      className="text-primary hover:underline"
                    >
                      Modifier mon profil
                    </Link>
                    .
                  </p>
                ) : null}
              </div>

              {/* Enseignement — subjects + levels. chip-display (read-only). */}
              <div className="card p-6 space-y-5">
                <h3 className="text-h3 text-white">Enseignement</h3>

                <div>
                  <p className="text-caption text-text-muted mb-2">
                    {isOwn ? "Mes matières" : "Matières enseignées"}
                  </p>
                  {subjectLabels.length === 0 ? (
                    <p className="text-body text-text-muted italic">
                      Aucune matière renseignée.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {subjectLabels.map((label) => (
                        <span key={label} className="chip chip-display">
                          {label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-caption text-text-muted mb-2">
                    {isOwn ? "Mes niveaux" : "Niveaux enseignés"}
                  </p>
                  {levelLabels.length === 0 ? (
                    <p className="text-body text-text-muted italic">
                      Aucun niveau renseigné.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {levelLabels.map((label) => (
                        <span key={label} className="chip chip-display">
                          {label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Établissement */}
              <div className="card p-6">
                <h3 className="text-h3 text-white mb-3 flex items-center gap-2">
                  <GraduationCap
                    size={18}
                    className="text-primary"
                    aria-hidden="true"
                  />
                  Établissement
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-body">
                  <div>
                    <dt className="text-caption text-text-muted">École</dt>
                    <dd className="text-text mt-0.5">
                      {profile.school ?? (
                        <span className="text-text-muted italic">
                          Non renseignée
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-caption text-text-muted">
                      Gouvernorat
                    </dt>
                    <dd className="text-text mt-0.5">
                      {regionLabel ?? (
                        <span className="text-text-muted italic">
                          Non renseigné
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>
          )}
          {tab === "bookmarks" && isOwn && (
            <section
              role="tabpanel"
              id="panel-bookmarks"
              aria-labelledby="tab-bookmarks"
            >
              <h2 className="sr-only">Mes ressources enregistrées</h2>
              {bookmarksError ? (
                <div className="card p-6 text-center space-y-3">
                  <p className="text-body text-text">{bookmarksError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      bookmarksLoadedRef.current = false;
                      void loadBookmarksPage(0, false);
                    }}
                    className="btn-outline inline-flex text-sm"
                  >
                    Réessayer
                  </button>
                </div>
              ) : bookmarksLoading && bookmarks.length === 0 ? (
                <p
                  className="text-body text-text-muted text-center py-10"
                  role="status"
                  aria-live="polite"
                >
                  Chargement…
                </p>
              ) : bookmarks.length === 0 ? (
                <div className="card p-8 text-center space-y-4">
                  <div
                    aria-hidden
                    className="mx-auto inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 text-primary"
                  >
                    <Bookmark className="w-6 h-6" strokeWidth={1.8} />
                  </div>
                  <p className="text-body text-text leading-relaxed max-w-md mx-auto">
                    Aucune ressource enregistrée. Marque les publications
                    utiles avec le marque-page pour les retrouver ici.
                  </p>
                </div>
              ) : (
                <>
                  <ul className="space-y-4">
                    {bookmarks.map((post, i) => (
                      <motion.li
                        key={post.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.45,
                          delay: Math.min(i * 0.04, 0.24),
                        }}
                      >
                        <PostCard
                          post={post}
                          subjectMap={subjectMap}
                          levelMap={levelMap}
                          onUpdate={onBookmarkedPostUpdated}
                        />
                      </motion.li>
                    ))}
                  </ul>
                  {bookmarksHasMore && (
                    <div className="mt-6 flex justify-center">
                      <button
                        type="button"
                        onClick={() =>
                          void loadBookmarksPage(bookmarksOffset, true)
                        }
                        disabled={bookmarksLoading}
                        className="btn-outline text-sm"
                      >
                        {bookmarksLoading ? "Chargement…" : "Voir plus"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   Tab button — ≥44 px tap target, full-width 50/50 on mobile,
   teal underline on active. */
function TabButton({
  label,
  badge,
  active,
  onClick,
  controls,
}: {
  label: string;
  badge?: number;
  active: boolean;
  onClick: () => void;
  controls: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={`tab-${controls.replace("panel-", "")}`}
      aria-selected={active}
      aria-controls={controls}
      onClick={onClick}
      className={[
        "relative inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3",
        "flex-1 sm:flex-none min-h-[44px] text-body font-medium transition-colors",
        active
          ? "text-primary"
          : "text-text-muted hover:text-white",
      ].join(" ")}
    >
      {label}
      {typeof badge === "number" && (
        <span
          className={[
            "text-caption font-semibold tabular-nums",
            active ? "text-primary" : "text-text-muted",
          ].join(" ")}
        >
          {badge}
        </span>
      )}
      <span
        aria-hidden
        className={[
          "absolute left-0 right-0 -bottom-px h-0.5 transition-all",
          active ? "bg-primary opacity-100" : "bg-transparent opacity-0",
        ].join(" ")}
      />
    </button>
  );
}
