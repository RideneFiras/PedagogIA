"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  GraduationCap,
  MessageSquare,
  Search,
  Send,
  X,
} from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { GoogleButton } from "@/features/auth/google-button";
import { api, ApiError, toggleBookmark } from "@/lib/api/client";
import type {
  Comment,
  Page,
  Post,
  Profile,
  ReactionKind,
  ReferenceData,
} from "@/types/api";

import { CommentsThread } from "@/features/comments/comments-thread";
import { ReactionPicker } from "@/features/posts/reaction-picker";
import { ReactionsModal } from "@/features/posts/reactions-modal";
import {
  DEFAULT_REACTION,
  REACTION_META,
  topReactionKinds,
  totalReactions,
} from "@/features/posts/reactions";
import { ShareButton } from "@/features/posts/share-button";

const LONG_PRESS_MS = 500;
const HOVER_OPEN_MS = 200;

type LikeResponse = {
  liked: boolean;
  likes_count: number;
  kind: ReactionKind | null;
  reactions_summary: Record<string, number>;
};

function applyOptimisticReaction(
  post: Post,
  next: ReactionKind | null,
): Post {
  const prev = post.my_reaction ?? null;
  const summary: Record<string, number> = { ...(post.reactions_summary ?? {}) };
  if (prev && prev !== next) {
    summary[prev] = Math.max(0, (summary[prev] ?? 0) - 1);
    if (summary[prev] === 0) delete summary[prev];
  }
  if (next && next !== prev) {
    summary[next] = (summary[next] ?? 0) + 1;
  }
  const total = Object.values(summary).reduce((a, b) => a + b, 0);
  return {
    ...post,
    my_reaction: next,
    liked_by_me: next !== null,
    likes_count: total,
    reactions_summary: summary,
  };
}

type Props = {
  initialPost: Post;
  initialComments: Page<Comment>;
  reference: ReferenceData;
  /** `null` means the viewer is anonymous — public-page mode. */
  viewer: Profile | null;
};

const OVERLAY_DISMISSED_KEY = "pedagogia.signup-overlay.dismissed";

export function PostDetail({ initialPost, initialComments, reference, viewer }: Props) {
  const [post, setPost] = useState<Post>(initialPost);
  const [busy, setBusy] = useState(false);
  // Author-side state for publishing a draft from the detail page. Kept
  // separate from `busy` (which gates the like button) so the two buttons
  // can be spinning independently if the user is impatient.
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const isAnon = viewer === null;
  // RLS guarantees a non-author never sees a draft — but the local check
  // keeps the banner / publish button tied to ownership, not just the flag.
  const isOwnDraft = post.is_draft && viewer?.id === post.author.id;
  // Path used as the OAuth `next` so anon viewers land back on this post
  // after sign-in (not the default `/app` feed). Stable across renders.
  const postPath = `/app/posts/${post.id}`;

  const subjectLabel = useMemo(() => {
    if (!post.subject) return null;
    return reference.subjects.find((s) => s.id === post.subject)?.label ?? null;
  }, [post.subject, reference.subjects]);

  const levelLabel = useMemo(() => {
    if (!post.level) return null;
    return reference.levels.find((l) => l.id === post.level)?.label ?? null;
  }, [post.level, reference.levels]);

  /* Sign-up overlay -----------------------------------------------------------
   * Anonymous viewers see a sticky bottom panel after they've scrolled ~30%
   * past the post (IntersectionObserver on a sentinel). Dismissal persists
   * for the tab session so a reader doesn't get nagged on every reload.
   */
  const [overlayVisible, setOverlayVisible] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const dismissedRef = useRef(false);

  useEffect(() => {
    if (!isAnon) return;
    if (typeof window === "undefined") return;
    dismissedRef.current =
      window.sessionStorage.getItem(OVERLAY_DISMISSED_KEY) === "1";
  }, [isAnon]);

  useEffect(() => {
    if (!isAnon) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const obs = new IntersectionObserver(
      (entries) => {
        const seen = entries.some((e) => e.isIntersecting);
        if (seen && !dismissedRef.current) {
          setOverlayVisible(true);
        }
      },
      { rootMargin: "0px 0px -20% 0px", threshold: 0 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [isAnon]);

  const dismissOverlay = useCallback(() => {
    setOverlayVisible(false);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(OVERLAY_DISMISSED_KEY, "1");
      dismissedRef.current = true;
    }
  }, []);

  /* Anon interaction trap — any like/comment/bookmark/share click on the
   * actions row forces the overlay open instead of acting. */
  const promptSignUp = useCallback(
    (e?: React.MouseEvent) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      dismissedRef.current = false;
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(OVERLAY_DISMISSED_KEY);
      }
      setOverlayVisible(true);
    },
    [],
  );

  // ──── Reactions (Phase 1.5.C) ──────────────────────────────────────────────
  const [pickerOpen, setPickerOpen] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpenTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
      if (hoverOpenTimer.current) clearTimeout(hoverOpenTimer.current);
    };
  }, []);

  const sendReaction = useCallback(
    async (next: ReactionKind | null) => {
      if (busy) return;
      setBusy(true);
      const snapshot = post;
      const wireKind = next ?? snapshot.my_reaction ?? DEFAULT_REACTION;
      setPost(applyOptimisticReaction(snapshot, next));
      try {
        const res = await api<LikeResponse>(`/posts/${snapshot.id}/like`, {
          method: "POST",
          auth: true,
          body: { kind: wireKind },
        });
        setPost((p) => ({
          ...p,
          liked_by_me: res.liked,
          likes_count: res.likes_count,
          my_reaction: res.kind,
          reactions_summary: res.reactions_summary,
        }));
      } catch {
        setPost(snapshot);
      } finally {
        setBusy(false);
      }
    },
    [busy, post],
  );

  const onPrimaryClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (isAnon) {
      promptSignUp(e);
      return;
    }
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    const current = post.my_reaction ?? null;
    const next: ReactionKind | null =
      current === null ? DEFAULT_REACTION : null;
    sendReaction(next);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (isAnon) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    longPressFired.current = false;
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true;
      setPickerOpen(true);
    }, LONG_PRESS_MS);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const onPointerEnter = (e: React.PointerEvent) => {
    if (isAnon) return;
    if (e.pointerType !== "mouse") return;
    if (hoverOpenTimer.current) clearTimeout(hoverOpenTimer.current);
    hoverOpenTimer.current = setTimeout(() => setPickerOpen(true), HOVER_OPEN_MS);
  };

  const onPointerLeave = (e: React.PointerEvent) => {
    cancelLongPress();
    if (e.pointerType !== "mouse") return;
    if (hoverOpenTimer.current) {
      clearTimeout(hoverOpenTimer.current);
      hoverOpenTimer.current = null;
    }
  };

  const handlePick = (kind: ReactionKind) => {
    setPickerOpen(false);
    const next: ReactionKind | null =
      post.my_reaction === kind ? null : kind;
    sendReaction(next);
  };

  const currentKind = post.my_reaction ?? null;
  const currentMeta = currentKind ? REACTION_META[currentKind] : null;
  const totalCount = totalReactions(post.reactions_summary) || post.likes_count;
  const topKinds = topReactionKinds(post.reactions_summary, 3);

  // ──── Bookmarks (Phase 1.5.H) ──────────────────────────────────────────────
  // Anon viewers see the icon but a tap forces the sign-up overlay open
  // (mirrors the reaction button's anon trap). Authenticated viewers get the
  // optimistic toggle.
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const isBookmarked = post.bookmarked_by_me ?? false;

  const onToggleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (isAnon) {
      promptSignUp(e);
      return;
    }
    if (bookmarkBusy) return;

    const snapshot = post;
    setBookmarkBusy(true);
    setPost({ ...snapshot, bookmarked_by_me: !isBookmarked });
    try {
      const res = await toggleBookmark(snapshot.id);
      setPost((p) => ({ ...p, bookmarked_by_me: res.bookmarked }));
    } catch {
      setPost(snapshot);
    } finally {
      setBookmarkBusy(false);
    }
  };

  // ──── Who-reacted modal (Phase 1.5.D) ──────────────────────────────────────
  const [reactorsOpen, setReactorsOpen] = useState(false);
  const openReactors = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (totalCount === 0) return;
    setReactorsOpen(true);
  };

  const onCommentsCountChange = (count: number) => {
    setPost((p) => ({ ...p, comments_count: count }));
  };

  const publishDraft = async () => {
    if (publishing) return;
    setPublishing(true);
    setPublishError(null);
    try {
      const updated = await api<Post>(`/posts/${post.id}`, {
        method: "PATCH",
        auth: true,
        body: { is_draft: false },
      });
      setPost(updated);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Publication impossible. Réessaie.";
      setPublishError(message);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg">
      <SlimTopBar viewer={viewer} signInNext={postPath} />

      <div className="glow-bg">
        <div className="max-w-3xl mx-auto px-4 md:px-6 lg:px-8 pt-6 md:pt-10 pb-32">
          {!isAnon && (
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-white mb-6 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour au fil
            </Link>
          )}

          {isOwnDraft && (
            <section
              aria-label="Brouillon"
              className="mb-4 card p-4 md:p-5 border border-primary/30 bg-primary/5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div
                    aria-hidden
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-primary/15 text-primary shrink-0"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-body font-semibold text-white">
                      Brouillon — visible uniquement par toi.
                    </div>
                    <div className="text-caption text-text-muted mt-0.5">
                      Publie quand tu es prêt — il apparaîtra dans le fil et
                      sur ton profil.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={publishDraft}
                  disabled={publishing}
                  className="btn-primary text-sm py-2 px-4 sm:shrink-0"
                >
                  <Send className="w-4 h-4" />
                  {publishing ? "Publication…" : "Publier"}
                </button>
              </div>
              {publishError && (
                <p className="field-error mt-3" role="alert" aria-live="polite">
                  {publishError}
                </p>
              )}
            </section>
          )}

          <motion.article
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="card p-6 md:p-8 mb-6"
          >
            {/* Author identity cluster */}
            <header className="flex items-center gap-3 mb-5">
              <Link
                href={`/app/profile/${post.author.id}`}
                className="flex items-center gap-3 min-w-0 group/author"
                onClick={isAnon ? promptSignUp : undefined}
              >
                <Avatar profile={post.author} size={48} textClassName="text-base" />
                <div className="min-w-0">
                  <div className="text-body font-semibold text-white truncate group-hover/author:text-primary transition-colors">
                    {post.author.full_name}
                  </div>
                  <div className="text-caption text-text-muted truncate">
                    {post.author.school
                      ? `${post.author.school} · ${timeAgo(post.created_at)}`
                      : timeAgo(post.created_at)}
                  </div>
                </div>
              </Link>
            </header>

            {/* Metadata chips — above the title so a scanner sees scope first */}
            {(subjectLabel || levelLabel) && (
              <div className="flex flex-wrap gap-2 mb-4">
                {subjectLabel && (
                  <span className="chip chip-display">
                    <BookOpen className="w-3 h-3" aria-hidden="true" />
                    {subjectLabel}
                  </span>
                )}
                {levelLabel && (
                  <span className="chip chip-display">
                    <GraduationCap className="w-3 h-3" aria-hidden="true" />
                    {levelLabel}
                  </span>
                )}
              </div>
            )}

            {/* Single-image hero ABOVE the title — Facebook-style "image is
                the lede" treatment when there's only one attachment. */}
            {post.attachments && post.attachments.length === 1 && (
              <section
                id="attachments"
                aria-label="Image de la publication"
                className="mb-6 overflow-hidden rounded-xl border border-white/5 bg-surface-2"
              >
                <Image
                  src={post.attachments[0].url}
                  alt=""
                  width={1600}
                  height={1200}
                  sizes="(max-width: 768px) 100vw, 720px"
                  className="w-full h-auto max-h-[720px] object-contain"
                  priority
                />
              </section>
            )}

            <h1 className="text-h1 text-white mb-4">{post.title}</h1>

            <div className="text-body-lg text-text whitespace-pre-wrap">
              {post.body}
            </div>

            {/* Multi-image gallery BELOW the body — vertical stack so each
                image reads at full width without cropping. */}
            {post.attachments && post.attachments.length >= 2 && (
              <section
                id="attachments"
                aria-label="Images de la publication"
                className="mt-6 flex flex-col gap-4"
              >
                {post.attachments.map((a) => (
                  <div
                    key={a.id}
                    className="overflow-hidden rounded-xl border border-white/5 bg-surface-2"
                  >
                    <Image
                      src={a.url}
                      alt=""
                      width={1600}
                      height={1200}
                      sizes="(max-width: 768px) 100vw, 720px"
                      className="w-full h-auto max-h-[720px] object-contain"
                    />
                  </div>
                ))}
              </section>
            )}

            {/* Actions row */}
            <div className="flex items-center gap-1 pt-5 mt-6 border-t border-white/5">
              <div className="relative" onPointerLeave={onPointerLeave}>
                <button
                  type="button"
                  onClick={onPrimaryClick}
                  onPointerDown={onPointerDown}
                  onPointerUp={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onPointerEnter={onPointerEnter}
                  disabled={busy}
                  aria-pressed={currentKind !== null}
                  aria-haspopup="menu"
                  aria-expanded={pickerOpen}
                  aria-label={
                    currentKind
                      ? `Réaction actuelle : ${REACTION_META[currentKind].label}. Appui long pour changer.`
                      : "J'aime. Appui long pour choisir une autre réaction."
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-all min-h-[44px] sm:min-h-0 select-none ${
                    currentKind
                      ? "text-primary bg-primary/10"
                      : "text-text-muted hover:text-white hover:bg-white/5"
                  } disabled:opacity-60`}
                >
                  <span aria-hidden className="text-base leading-none">
                    {currentMeta ? currentMeta.emoji : "👍"}
                  </span>
                  <span>
                    {currentMeta ? currentMeta.label : "J'aime"}
                    {totalCount > 0 ? ` · ${totalCount}` : ""}
                  </span>
                </button>
                {!isAnon && (
                  <ReactionPicker
                    open={pickerOpen}
                    onPick={handlePick}
                    onDismiss={() => setPickerOpen(false)}
                  />
                )}
              </div>
              {totalCount > 0 && (
                <button
                  type="button"
                  onClick={openReactors}
                  aria-label="Voir qui a réagi"
                  className="inline-flex items-center gap-1 ml-1 rounded-full px-2 py-1 text-caption text-text-muted hover:text-white hover:bg-white/5 transition-colors min-h-[44px] sm:min-h-0"
                >
                  {topKinds.length > 0 && (
                    <span aria-hidden className="inline-flex items-center -space-x-1">
                      {topKinds.map((k) => (
                        <span
                          key={k}
                          className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-surface-2 border border-bg text-[12px] leading-none"
                          title={REACTION_META[k].label}
                        >
                          {REACTION_META[k].emoji}
                        </span>
                      ))}
                    </span>
                  )}
                  <span className="hidden sm:inline">{totalCount}</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-text-muted min-h-[44px] sm:min-h-0">
                <MessageSquare className="w-4 h-4" />
                <span>
                  Commenter
                  {post.comments_count > 0 ? ` · ${post.comments_count}` : ""}
                </span>
              </span>
              {isAnon ? (
                <button
                  type="button"
                  onClick={promptSignUp}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-text-muted hover:text-white hover:bg-white/5 transition-colors min-h-[44px] sm:min-h-0"
                >
                  <span aria-hidden>↗</span>
                  <span>Partager</span>
                </button>
              ) : (
                <ShareButton postId={post.id} postTitle={post.title} />
              )}
              <button
                type="button"
                onClick={onToggleBookmark}
                disabled={bookmarkBusy}
                aria-pressed={!isAnon && isBookmarked}
                aria-label={
                  isAnon
                    ? "Enregistrer"
                    : isBookmarked
                      ? "Retirer des favoris"
                      : "Enregistrer"
                }
                title={
                  isAnon
                    ? "Connecte-toi pour enregistrer"
                    : isBookmarked
                      ? "Retirer des favoris"
                      : "Enregistrer dans Mes ressources"
                }
                className={`ml-auto inline-flex items-center justify-center w-10 h-10 rounded-lg transition-colors disabled:opacity-60 ${
                  !isAnon && isBookmarked
                    ? "text-primary hover:bg-primary/10"
                    : "text-text-muted hover:text-white hover:bg-white/5"
                }`}
              >
                {!isAnon && isBookmarked ? (
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </motion.article>

          {/* Sentinel — used by the IntersectionObserver to trigger the
              sign-up overlay once anon visitors scroll past the post body. */}
          <div ref={sentinelRef} aria-hidden="true" className="h-1" />

          <motion.div
            id="comments"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 }}
            // scroll-margin clears the sticky slim top bar (h-14 = 3.5rem)
            // when arriving via "#comments" anchor from the feed card.
            style={{ scrollMarginTop: "5rem" }}
          >
            {isAnon ? (
              <AnonCommentsView
                comments={initialComments}
                onPromptSignUp={promptSignUp}
              />
            ) : (
              <CommentsThread
                postId={post.id}
                initial={initialComments}
                viewer={viewer}
                onCountChange={onCommentsCountChange}
              />
            )}
          </motion.div>
        </div>
      </div>

      {isAnon && overlayVisible && (
        <SignUpOverlay onDismiss={dismissOverlay} postId={post.id} />
      )}

      <ReactionsModal
        postId={post.id}
        open={reactorsOpen}
        onClose={() => setReactorsOpen(false)}
        summary={post.reactions_summary ?? {}}
      />
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <SlimTopBar> — minimal header rendered above the post for the standalone
 * (out-of-shell) public detail page.
 * Logged-in: avatar pill + "Retour au fil".
 * Anonymous: "Se connecter" Google CTA.
 * ────────────────────────────────────────────────────────────────────────── */
function SlimTopBar({
  viewer,
  signInNext = "/app",
}: {
  viewer: Profile | null;
  /** Path to return to after OAuth. Defaults to `/app` for the not-found / error chrome. */
  signInNext?: string;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/60">
      <div className="max-w-5xl mx-auto px-4 md:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <Image
            src="/logo.png"
            alt="Pedagog'IA"
            width={32}
            height={32}
            className="logo-blend"
          />
          <span className="hidden sm:inline text-h3 text-white">Pedagog'IA</span>
        </Link>

        {viewer ? (
          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="text-caption text-text-muted hover:text-white transition-colors"
            >
              Retour au fil
            </Link>
            <Link
              href="/app/profile"
              className="flex items-center gap-2 rounded-full pl-1 pr-3 py-1 border border-white/10 hover:border-white/25 transition-colors"
              aria-label="Mon profil"
            >
              <Avatar profile={viewer} size={28} textClassName="text-xs" />
              <span className="hidden sm:inline text-caption text-white truncate max-w-[140px]">
                {viewer.full_name}
              </span>
            </Link>
          </div>
        ) : (
          <GoogleButton
            label="Se connecter"
            variant="pill"
            size="md"
            withIcon={false}
            next={signInNext}
          />
        )}
      </div>
    </header>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <AnonCommentsView> — read-only comments rendering for anon viewers.
 * Mirrors the visual rhythm of <CommentsThread> but swaps the composer for a
 * sign-in prompt. No mutations, no delete buttons.
 * ────────────────────────────────────────────────────────────────────────── */
function AnonCommentsView({
  comments,
  onPromptSignUp,
}: {
  comments: Page<Comment>;
  onPromptSignUp: (e?: React.MouseEvent) => void;
}) {
  const items = comments.items;

  return (
    <section className="card p-5 md:p-6">
      <h2 className="text-h2 text-white mb-4 flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-primary" strokeWidth={1.8} />
        Discussion
        <span className="text-text-muted text-caption font-medium">
          ({items.length})
        </span>
      </h2>

      <button
        type="button"
        onClick={onPromptSignUp}
        className="w-full text-left rounded-xl border border-dashed border-white/15 bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/25 transition-colors px-4 py-3 mb-5 text-text-muted text-body"
      >
        Connecte-toi pour commenter.
      </button>

      {items.length === 0 ? (
        <p className="text-text-muted text-body py-6 text-center">
          Aucune réponse pour le moment.
        </p>
      ) : (
        <ul className="space-y-4">
          {items.map((c) => (
            <li key={c.id} className="flex items-start gap-3">
              <Avatar profile={c.author} size={36} textClassName="text-xs" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-body font-semibold text-white truncate">
                    {c.author.full_name}
                  </span>
                  <span className="text-caption text-text-muted">
                    {timeAgo(c.created_at)}
                  </span>
                </div>
                <p className="text-text leading-relaxed whitespace-pre-wrap mt-0.5 text-body">
                  {c.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <SignUpOverlay> — Facebook-style sticky bottom panel for anon visitors.
 * Triggered by the page's IntersectionObserver once they've scrolled past the
 * sentinel, OR forced open when they try to interact (like/comment/share).
 * "Continuer la lecture" or a tap on the dimmed backdrop dismisses for the tab
 * session. The Google OAuth button passes the current path as `next` so the
 * user lands BACK on this post after signing in (not the default `/app`).
 * ────────────────────────────────────────────────────────────────────────── */
function SignUpOverlay({
  onDismiss,
  postId,
}: {
  onDismiss: () => void;
  postId: string;
}) {
  // Resolved once on mount — `window.location.pathname` is the post URL the
  // anon viewer arrived on (e.g. `/app/posts/<id>`). Falling back to the
  // canonical detail route keeps the SSR / first-render path safe.
  const nextPath = useMemo(() => {
    if (typeof window === "undefined") return `/app/posts/${postId}`;
    return window.location.pathname || `/app/posts/${postId}`;
  }, [postId]);

  return (
    <>
      {/* Backdrop — tap-to-dismiss matches the mobile "sheet" mental model.
          Sits below the panel (z-30) so taps outside the card close it but
          taps inside the panel itself still fall through to its buttons. */}
      <motion.button
        type="button"
        onClick={onDismiss}
        aria-label="Fermer"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-30 bg-bg/60 backdrop-blur-[2px] cursor-pointer"
      />
      <motion.div
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0 }}
        transition={{ type: "tween", duration: 0.28, ease: "easeOut" }}
        role="region"
        aria-label="Rejoindre Pedagog'IA"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85"
      >
        <div className="max-w-3xl mx-auto px-4 md:px-6 py-4 md:py-5 flex flex-col md:flex-row md:items-center gap-3 md:gap-5 relative">
          {/* Mobile close — absolute-positioned so the heading reads cleanly */}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fermer"
            className="md:hidden absolute top-3 right-3 inline-flex items-center justify-center w-9 h-9 rounded-full text-text-muted hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex-1 min-w-0 pr-10 md:pr-0">
            <div className="text-body font-semibold text-white">
              Rejoins Pedagog'IA pour réagir et commenter
            </div>
            <div className="text-caption text-text-muted mt-0.5">
              C'est gratuit — la plateforme des enseignants tunisiens.
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 shrink-0">
            <GoogleButton
              label="Continuer avec Google"
              variant="primary"
              size="md"
              next={nextPath}
            />
            <button
              type="button"
              onClick={onDismiss}
              className="text-caption text-text-muted hover:text-white underline underline-offset-2 self-center sm:self-auto min-h-[44px] sm:min-h-0 px-2"
            >
              Continuer la lecture
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

/* Re-exported for the empty-state page in app/posts/[id]/page.tsx */
export function PostDetailNotFound({ viewer }: { viewer: Profile | null }) {
  return (
    <div className="min-h-screen bg-bg">
      <SlimTopBar viewer={viewer} />
      <div className="glow-bg">
        <div className="max-w-xl mx-auto px-4 md:px-6 pt-16 pb-24 text-center">
          <div
            aria-hidden
            className="mx-auto mb-6 inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 text-primary"
          >
            <Search className="w-7 h-7" strokeWidth={1.8} />
          </div>
          <h1 className="text-h1 text-white mb-3">
            Ce post est introuvable.
          </h1>
          <p className="text-body text-text-muted mb-8 leading-relaxed">
            Le lien que tu as suivi pointe vers une publication qui n'existe plus
            ou a été supprimée par son auteur. Pas de souci — il y a beaucoup
            d'autres choses à lire.
          </p>
          {viewer ? (
            <Link href="/app" className="btn-primary inline-flex items-center gap-2">
              <ArrowLeft className="w-4 h-4" />
              Retour au fil
            </Link>
          ) : (
            <Link href="/" className="btn-outline inline-flex items-center gap-2">
              <ArrowLeft className="w-4 h-4" />
              Retour à l'accueil
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function PostDetailError({ viewer }: { viewer: Profile | null }) {
  return (
    <div className="min-h-screen bg-bg">
      <SlimTopBar viewer={viewer} />
      <div className="glow-bg">
        <div className="max-w-xl mx-auto px-4 md:px-6 pt-16 pb-24 text-center">
          <div
            aria-hidden
            className="mx-auto mb-6 inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-500/10 text-red-400"
          >
            <AlertCircle className="w-7 h-7" strokeWidth={1.8} />
          </div>
          <h1 className="text-h1 text-white mb-3">
            Quelque chose s'est mal passé.
          </h1>
          <p className="text-body text-text-muted mb-8 leading-relaxed">
            On n'arrive pas à charger cette publication pour l'instant. Réessaie
            dans un instant — si le problème persiste, écris-nous.
          </p>
          {viewer ? (
            <Link href="/app" className="btn-primary inline-flex items-center gap-2">
              <ArrowLeft className="w-4 h-4" />
              Retour au fil
            </Link>
          ) : (
            <Link href="/" className="btn-outline inline-flex items-center gap-2">
              <ArrowLeft className="w-4 h-4" />
              Retour à l'accueil
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "à l’instant";
  const m = Math.floor(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `il y a ${d} j`;
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

