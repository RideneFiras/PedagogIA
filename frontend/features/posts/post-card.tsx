"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  GraduationCap,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { api, toggleBookmark } from "@/lib/api/client";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { Post, ReactionKind } from "@/types/api";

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

function applyOptimistic(
  post: Post,
  nextKind: ReactionKind | null,
): Post {
  const prev = post.my_reaction ?? null;
  const summary: Record<string, number> = { ...(post.reactions_summary ?? {}) };
  if (prev && prev !== nextKind) {
    summary[prev] = Math.max(0, (summary[prev] ?? 0) - 1);
    if (summary[prev] === 0) delete summary[prev];
  }
  if (nextKind && nextKind !== prev) {
    summary[nextKind] = (summary[nextKind] ?? 0) + 1;
  }
  const total = Object.values(summary).reduce((a, b) => a + b, 0);
  return {
    ...post,
    my_reaction: nextKind,
    liked_by_me: nextKind !== null,
    likes_count: total,
    reactions_summary: summary,
  };
}

type Props = {
  post: Post;
  subjectMap: Map<string, string>;
  levelMap: Map<string, string>;
  /** Optional region map — falls back to using `post.author` only. */
  regionMap?: Map<string, string>;
  onUpdate: (post: Post) => void;
  /** Called after a successful delete so the parent can drop the card. */
  onDelete?: (postId: string) => void;
};

export function PostCard({
  post,
  subjectMap,
  levelMap,
  regionMap,
  onUpdate,
  onDelete,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = supabaseBrowser();
    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      setViewerId(data.user?.id ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isMine = viewerId !== null && viewerId === post.author.id;

  const openDetail = () => router.push(`/app/posts/${post.id}`);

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

  const sendReaction = async (next: ReactionKind | null) => {
    if (busy) return;
    setBusy(true);

    const snapshot = post;
    // For "remove reaction" we POST the same kind again — backend toggles off.
    // For "switch to next kind" we POST the new kind.
    const wireKind = next ?? snapshot.my_reaction ?? DEFAULT_REACTION;
    onUpdate(applyOptimistic(snapshot, next));

    try {
      const res = await api<LikeResponse>(`/posts/${snapshot.id}/like`, {
        method: "POST",
        auth: true,
        body: { kind: wireKind },
      });
      onUpdate({
        ...snapshot,
        liked_by_me: res.liked,
        likes_count: res.likes_count,
        my_reaction: res.kind,
        reactions_summary: res.reactions_summary,
      });
    } catch {
      onUpdate(snapshot);
    } finally {
      setBusy(false);
    }
  };

  const onPrimaryClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    // Suppress the click that synthesises after a long-press fires.
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    // Toggle: if reacted → un-react; if not → react with current default.
    const current = post.my_reaction ?? null;
    const next: ReactionKind | null =
      current === null ? DEFAULT_REACTION : null;
    sendReaction(next);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    // Only arm long-press on the primary pointer button or touch / pen.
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
    // If the user picks their already-selected kind from the panel, treat as
    // a toggle-off — matches the backend's same-kind-deletes semantics.
    const next: ReactionKind | null =
      post.my_reaction === kind ? null : kind;
    sendReaction(next);
  };

  const currentKind = post.my_reaction ?? null;
  const currentMeta = currentKind ? REACTION_META[currentKind] : null;
  const totalCount = totalReactions(post.reactions_summary) || post.likes_count;
  const topKinds = topReactionKinds(post.reactions_summary, 3);

  // ──── Bookmarks (Phase 1.5.H) ──────────────────────────────────────────────
  // Decoupled from `busy` (which gates the reaction button) so a viewer can
  // bookmark while a reaction round trip is in flight — the two actions don't
  // contend for the same in-memory state.
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const isBookmarked = post.bookmarked_by_me ?? false;

  const onToggleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (bookmarkBusy) return;

    const snapshot = post;
    setBookmarkBusy(true);
    // Optimistic flip — feels instant, reverts on error.
    onUpdate({ ...snapshot, bookmarked_by_me: !isBookmarked });
    try {
      const res = await toggleBookmark(snapshot.id);
      onUpdate({ ...snapshot, bookmarked_by_me: res.bookmarked });
    } catch {
      onUpdate(snapshot);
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

  const onDeletePost = async () => {
    if (busy) return;
    if (!window.confirm("Supprimer cette publication ? Cette action est définitive.")) {
      return;
    }
    setBusy(true);
    try {
      await api<void>(`/posts/${post.id}`, { method: "DELETE", auth: true });
      onDelete?.(post.id);
      router.refresh();
    } catch {
      // Surface a minimal cue — full toast system is out of scope here.
      window.alert("Suppression impossible. Réessaie.");
    } finally {
      setBusy(false);
    }
  };

  const subjectLabel = post.subject ? subjectMap.get(post.subject) : null;
  const levelLabel = post.level ? levelMap.get(post.level) : null;
  // Author region is not on the AuthorMini payload today — leave hook in place
  // for when the backend exposes it. Card stays graceful without it.
  const regionLabel = regionMap && post.author && (post.author as { region?: string | null }).region
    ? regionMap.get((post.author as { region?: string | null }).region!)
    : null;

  return (
    <article className="card card-interactive p-5 md:p-6 relative">
      {/* Defensive draft badge — drafts are filtered out of the public feed
          backend-side, but if a draft ever surfaces here we want it labelled
          rather than blending in with public posts. */}
      {post.is_draft && (
        <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-primary/15 text-primary text-[11px] uppercase tracking-wider px-2 py-0.5 font-semibold">
          <BookmarkPlus className="w-3 h-3" aria-hidden="true" />
          Brouillon
        </div>
      )}
      {/* Author + menu */}
      <header className="flex items-start justify-between gap-3 mb-4">
        <Link
          href={`/app/profile/${post.author.id}`}
          className="flex items-center gap-3 min-w-0 group/author"
        >
          <Avatar profile={post.author} size={40} textClassName="text-sm" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate group-hover/author:text-primary transition-colors">
              {post.author.full_name}
            </div>
            <div className="text-xs text-text-muted truncate">
              {post.author.school
                ? `${post.author.school} · ${timeAgo(post.created_at)}`
                : timeAgo(post.created_at)}
            </div>
          </div>
        </Link>

        {isMine && (
          <PostMenu
            onEdit={() => router.push(`/app/posts/${post.id}?edit=1`)}
            onDelete={onDeletePost}
          />
        )}
      </header>

      {/* Clickable body region — title + body + tags. Actions row sits outside. */}
      <Link
        href={`/app/posts/${post.id}`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openDetail();
          }
        }}
        className="block group/body"
      >
        <h2 className="text-h3 text-white mb-2 line-clamp-3 group-hover/body:text-primary transition-colors">
          {post.title}
        </h2>
        <p className="text-text leading-relaxed whitespace-pre-wrap mb-4 line-clamp-4">
          {post.body}
        </p>

        {post.attachments && post.attachments.length > 0 && (
          <AttachmentThumbs attachments={post.attachments} />
        )}

        {(subjectLabel || levelLabel || regionLabel) && (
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
            {regionLabel && (
              <span className="chip chip-display">
                <MapPin className="w-3 h-3" aria-hidden="true" />
                {regionLabel}
              </span>
            )}
          </div>
        )}
      </Link>

      {/* Actions */}
      <div className="flex items-center gap-1 pt-3 border-t border-white/5">
        <div
          className="relative"
          onPointerLeave={onPointerLeave}
        >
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
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all min-h-[44px] sm:min-h-0 select-none ${
              currentKind
                ? "text-primary bg-primary/10"
                : "text-text-muted hover:text-white hover:bg-white/5"
            } disabled:opacity-60`}
          >
            {currentMeta ? (
              <span aria-hidden className="text-base leading-none">
                {currentMeta.emoji}
              </span>
            ) : (
              <span aria-hidden className="text-base leading-none">
                👍
              </span>
            )}
            <span>
              {currentMeta ? currentMeta.label : "J'aime"}
              {totalCount > 0 ? ` · ${totalCount}` : ""}
            </span>
          </button>
          <ReactionPicker
            open={pickerOpen}
            onPick={handlePick}
            onDismiss={() => setPickerOpen(false)}
          />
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
        <Link
          href={`/app/posts/${post.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-text-muted hover:text-white hover:bg-white/5 transition-colors min-h-[44px] sm:min-h-0"
        >
          <MessageSquare className="w-4 h-4" />
          <span>
            Commenter{post.comments_count > 0 ? ` · ${post.comments_count}` : ""}
          </span>
        </Link>
        <ShareButton postId={post.id} postTitle={post.title} />
        <button
          type="button"
          onClick={onToggleBookmark}
          disabled={bookmarkBusy}
          aria-pressed={isBookmarked}
          aria-label={isBookmarked ? "Retirer des favoris" : "Enregistrer"}
          title={isBookmarked ? "Retirer des favoris" : "Enregistrer dans Mes ressources"}
          className={`ml-auto inline-flex items-center justify-center w-10 h-10 rounded-lg transition-colors disabled:opacity-60 ${
            isBookmarked
              ? "text-primary hover:bg-primary/10"
              : "text-text-muted hover:text-white hover:bg-white/5"
          }`}
        >
          {isBookmarked ? (
            <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Bookmark className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {post.comments_count > 0 && (
        <Link
          href={`/app/posts/${post.id}#comments`}
          className="mt-3 inline-block text-caption text-text-muted hover:text-primary transition-colors"
        >
          Voir {post.comments_count === 1
            ? "1 commentaire"
            : `${post.comments_count} commentaires`}
        </Link>
      )}

      <ReactionsModal
        postId={post.id}
        open={reactorsOpen}
        onClose={() => setReactorsOpen(false)}
        summary={post.reactions_summary ?? {}}
      />
    </article>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <PostMenu> — 3-dot dropdown for the post owner.
 * Click outside / Esc closes. "Modifier" is a deliberate stub: inline post
 * editing is out of this wave's scope and "soon" lets the slot stay reserved.
 * ────────────────────────────────────────────────────────────────────────── */
function PostMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Actions sur la publication"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center justify-center w-9 h-9 rounded-full text-text-muted hover:text-white hover:bg-white/10 transition-colors"
      >
        <MoreHorizontal className="w-5 h-5" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-20 w-56 rounded-xl border border-white/10 bg-surface shadow-lg overflow-hidden"
          style={{ backgroundColor: "#1c3148" }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="w-full flex items-center gap-2 px-4 py-3 text-sm text-text hover:bg-white/5 transition-colors"
          >
            <Pencil className="w-4 h-4" />
            <span>Modifier</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="w-full flex items-center gap-2 px-4 py-3 text-sm text-[var(--danger)] hover:bg-white/5 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Supprimer</span>
          </button>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <AttachmentThumbs> — feed-card thumbnail layout for post attachments.
 *
 * Layout rules (Phase 1.5.G):
 *   - 1 image  → full-width, capped at 400 px tall, object-cover.
 *   - 2+ images → 2-column grid showing the first 2; a "+N" overlay sits over
 *     the second tile when the total is greater than 2. The full carousel
 *     lives on the detail page.
 *
 * Wrapped in a `<span>` rather than a `<Link>` because the parent `<Link>`
 * already covers this clickable area — nested anchors are invalid markup.
 * ────────────────────────────────────────────────────────────────────────── */
function AttachmentThumbs({
  attachments,
}: {
  attachments: NonNullable<Post["attachments"]>;
}) {
  if (attachments.length === 0) return null;

  if (attachments.length === 1) {
    const a = attachments[0];
    return (
      <div className="mb-4 overflow-hidden rounded-xl border border-white/5 bg-surface-2">
        <Image
          src={a.url}
          alt=""
          width={1200}
          height={800}
          sizes="(max-width: 768px) 100vw, 720px"
          className="w-full h-auto max-h-[400px] object-cover"
        />
      </div>
    );
  }

  const visible = attachments.slice(0, 2);
  const remaining = attachments.length - 2;

  return (
    <div className="mb-4 grid grid-cols-2 gap-1 overflow-hidden rounded-xl border border-white/5 bg-surface-2">
      {visible.map((a, i) => (
        <div
          key={a.id}
          className="relative aspect-square bg-surface-2"
        >
          <Image
            src={a.url}
            alt=""
            fill
            sizes="(max-width: 768px) 50vw, 360px"
            className="object-cover"
          />
          {i === 1 && remaining > 0 && (
            <span
              aria-hidden
              className="absolute inset-0 flex items-center justify-center bg-black/55 text-white text-h2 font-semibold"
            >
              +{remaining}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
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
