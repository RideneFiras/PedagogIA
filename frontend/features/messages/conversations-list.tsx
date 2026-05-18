"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import type { Conversation, Page } from "@/types/api";

/* ─────────────────────────────────────────────────────────────────────────────
 * <ConversationsList> — body of the `/app/messages` page.
 *
 * One row per conversation: avatar + name + last-message preview + relative
 * time + per-row unread dot. Click navigates to `/app/messages/{id}`.
 *
 * Static for v1 (no infinite scroll / load-more) — the typical teacher will
 * have <50 active threads. When that stops being true the `Page<Conversation>`
 * shape already supports paging — add the same load-more pattern the feed
 * uses.
 * ────────────────────────────────────────────────────────────────────────── */

type Props = {
  initial: Page<Conversation>;
};

export function ConversationsList({ initial }: Props) {
  const items = initial.items;

  if (items.length === 0) {
    return (
      <div className="card p-8 text-center space-y-3">
        <MessageCircle
          className="mx-auto text-text-muted"
          size={36}
          strokeWidth={1.6}
          aria-hidden="true"
        />
        <p className="text-text-muted text-body">
          Aucune conversation. Démarre une discussion depuis le profil
          d&apos;un enseignant.
        </p>
      </div>
    );
  }

  return (
    <ul className="card divide-y divide-white/5">
      {items.map((c) => (
        <ConversationRow key={c.id} conversation={c} />
      ))}
    </ul>
  );
}

function ConversationRow({ conversation }: { conversation: Conversation }) {
  const other = conversation.other_participant;
  const last = conversation.last_message;
  const unread = conversation.unread_count > 0;

  // Preview copy — sender prefix only when the LAST message was from "us"
  // (FB / Messenger idiom: "Toi : …"). Otherwise just the body.
  const preview = (() => {
    if (!last) return "Pas encore de message. Lance la conversation !";
    const fromOther = last.sender.id === other.id;
    const body = (last.body ?? "").replace(/\s+/g, " ").trim();
    return fromOther ? body : `Toi : ${body}`;
  })();

  return (
    <li>
      <Link
        href={`/app/messages/${conversation.id}`}
        className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${
          unread ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-white/5"
        }`}
      >
        <Avatar profile={other} size={44} textClassName="text-sm" />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <p
              className={`text-body truncate ${
                unread ? "font-semibold text-white" : "text-white"
              }`}
            >
              {other.full_name}
            </p>
            <span className="text-[12px] text-text-muted shrink-0">
              {timeAgo(conversation.last_message_at)}
            </span>
          </div>
          <p
            className={`mt-0.5 text-caption truncate ${
              unread ? "text-text" : "text-text-muted"
            }`}
          >
            {preview}
          </p>
        </div>
        {unread && (
          <span
            aria-label="Non lu"
            className="mt-2 w-2 h-2 rounded-full bg-primary shrink-0"
          />
        )}
      </Link>
    </li>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "à l’instant";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} j`;
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
}
