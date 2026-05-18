"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CheckCheck } from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { api } from "@/lib/api/client";
import type {
  MarkAllReadResponse,
  Notification,
  Page,
} from "@/types/api";

/* ─────────────────────────────────────────────────────────────────────────────
 * <NotificationsList> — full notifications page body.
 *
 * CLAUDE.md §1 — sentence-form rule, NON-NEGOTIABLE:
 *   Notification copy is ALWAYS a complete French sentence built from the
 *   actor's name + the verb. It NEVER contains a numeric badge ("5 nouveaux"
 *   etc.). The bell may show a dot, but the list says sentences.
 *
 * Sentence templates (verbatim, kept here as the source of truth):
 *   like:    "{first} a aimé «{post_title}»."  (or "a aimé ta publication" if no title)
 *   comment: "{first} a commenté «{post_title}»."  (+ comment_excerpt under)
 *   follow:  "{first} t'a suivi(e)."
 *
 * Auto-mark-as-read fires 2s after mount — long enough that a user glancing
 * at a freshly-pushed notification can still tell it was unread (visual
 * unread bar), short enough that the bell-dot drops fast. The endpoint is
 * idempotent so a second call is a no-op.
 * ────────────────────────────────────────────────────────────────────────── */

const AUTO_MARK_DELAY_MS = 2000;

type Props = {
  viewerId: string;
  initial: Page<Notification>;
};

export function NotificationsList({ initial }: Props) {
  const [items, setItems] = useState<Notification[]>(initial.items);
  const [marking, setMarking] = useState(false);

  // Mirror "read_at" locally so the unread-pill drops immediately on click /
  // bulk-mark — we don't refetch the page just to clear the dot.
  const markLocal = (predicate: (n: Notification) => boolean) => {
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((n) => (predicate(n) && n.read_at === null ? { ...n, read_at: now } : n)),
    );
  };

  const onMarkAll = async () => {
    if (marking) return;
    setMarking(true);
    markLocal(() => true);
    try {
      await api<MarkAllReadResponse>("/me/notifications/read-all", {
        method: "POST",
        auth: true,
      });
    } catch {
      // Swallow — the optimistic markLocal already updated the UI; the next
      // poll on the bell will reconcile if the server disagrees.
    } finally {
      setMarking(false);
    }
  };

  // Auto-mark-all 2s after the page mounts. Cancels on unmount in case the
  // user immediately navigates away (don't fire stray writes).
  useEffect(() => {
    const id = setTimeout(() => {
      void onMarkAll();
    }, AUTO_MARK_DELAY_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasAnyUnread = useMemo(
    () => items.some((n) => n.read_at === null),
    [items],
  );

  if (items.length === 0) {
    return (
      <div className="card p-8 text-center">
        <p className="text-text-muted text-body">
          Aucune notification pour l&apos;instant. Quand quelqu&apos;un réagit, commente ou te suit, tu le verras ici.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-text-muted text-caption">
          Les plus récentes d&apos;abord.
        </p>
        <button
          type="button"
          onClick={onMarkAll}
          disabled={marking || !hasAnyUnread}
          className="inline-flex items-center gap-1.5 text-caption text-text-muted hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <CheckCheck className="w-4 h-4" strokeWidth={1.8} />
          Tout marquer comme lu
        </button>
      </div>

      <ul className="card divide-y divide-white/5">
        {items.map((n) => (
          <NotificationRow
            key={n.id}
            notification={n}
            onClicked={() => markLocal((x) => x.id === n.id)}
          />
        ))}
      </ul>
    </div>
  );
}

type RowProps = {
  notification: Notification;
  onClicked: () => void;
};

function NotificationRow({ notification, onClicked }: RowProps) {
  const unread = notification.read_at === null;
  const href = hrefFor(notification);
  const onClick = async () => {
    onClicked();
    try {
      await api(`/me/notifications/${notification.id}/read`, {
        method: "POST",
        auth: true,
      });
    } catch {
      // Optimistic update stands; next poll will reconcile.
    }
  };

  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${
          unread ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-white/5"
        }`}
      >
        <Avatar profile={notification.actor} size={40} textClassName="text-sm" />
        <div className="flex-1 min-w-0">
          <Sentence notification={notification} />
          {notification.kind === "comment" && notification.comment_excerpt && (
            <p className="mt-1 text-caption text-text-muted line-clamp-2">
              « {notification.comment_excerpt} »
            </p>
          )}
          <p className="mt-1 text-[12px] text-text-muted">
            {timeAgo(notification.created_at)}
          </p>
        </div>
        {unread && (
          <span
            aria-label="Non lue"
            className="mt-2 w-2 h-2 rounded-full bg-primary shrink-0"
          />
        )}
      </Link>
    </li>
  );
}

/**
 * Renders the French sentence for a notification.
 *
 * Templates (source of truth — change here, not on the server):
 *   like:    "<strong>{first}</strong> a aimé «{post_title}»."
 *            → falls back to "a aimé ta publication." if title is missing
 *   comment: "<strong>{first}</strong> a commenté «{post_title}»."
 *            → falls back to "a commenté ta publication."
 *   follow:  "<strong>{first}</strong> t'a suivi(e)."
 */
function Sentence({ notification }: { notification: Notification }) {
  const first = firstName(notification.actor.full_name);

  if (notification.kind === "follow") {
    return (
      <p className="text-body">
        <strong className="font-semibold text-white">{first}</strong> t&apos;a suivi(e).
      </p>
    );
  }

  const postTitle = notification.post?.title?.trim();
  const subject =
    postTitle && postTitle.length > 0 ? (
      <>
        «&nbsp;<span className="text-white/90">{postTitle}</span>&nbsp;»
      </>
    ) : (
      <>ta publication</>
    );

  if (notification.kind === "like") {
    return (
      <p className="text-body">
        <strong className="font-semibold text-white">{first}</strong> a aimé {subject}.
      </p>
    );
  }

  // kind === "comment"
  return (
    <p className="text-body">
      <strong className="font-semibold text-white">{first}</strong> a commenté {subject}.
    </p>
  );
}

function firstName(full: string): string {
  const trimmed = full.trim();
  if (!trimmed) return "Quelqu'un";
  return trimmed.split(/\s+/)[0]!;
}

function hrefFor(n: Notification): string {
  if (n.kind === "follow") return `/app/profile/${n.actor.id}`;
  if (n.post?.id) return `/app/posts/${n.post.id}`;
  // Defensive — post missing on a like/comment notification should be rare
  // (CASCADE drops the row when the post is deleted), but route to the
  // actor's profile so the click is never a dead-end.
  return `/app/profile/${n.actor.id}`;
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
  });
}
