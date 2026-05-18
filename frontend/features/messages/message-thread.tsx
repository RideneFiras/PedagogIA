"use client";

import Link from "next/link";
import {
  KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronLeft, Send } from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { listMessages, sendMessage } from "@/lib/api/client";
import type { AuthorMini, Conversation, Message, Page } from "@/types/api";

/* ─────────────────────────────────────────────────────────────────────────────
 * <MessageThread> — full chat thread view.
 *
 * Header: avatar + name of the other participant (Link to their profile).
 * Body : reverse-chronological list of messages (newest at bottom), grouped
 *        visually by sender — right-aligned teal bubble for own, left-aligned
 *        surface bubble for the other party.
 * Footer: auto-grow textarea + send button. Enter sends, Shift+Enter newlines.
 *        Optimistic append on send (we slot a temp row in the local list and
 *        replace it with the server row once the POST resolves).
 *
 * Pagination: backend returns newest-first. We hold messages newest-first in
 * state and reverse for render so the most recent message lands at the
 * bottom. "Load older messages" pulls the next page (older messages =
 * higher offset).
 *
 * Polling: 5s while the tab is focused. Listens for `read_at` updates as
 * a side effect — when the other party reads your message, the read_at
 * timestamp shows up here on the next poll. Phase 2 swaps to Realtime.
 * ────────────────────────────────────────────────────────────────────────── */

const PAGE_SIZE = 50;
const POLL_INTERVAL_MS = 5_000;
const TEXTAREA_MAX_PX = 160;

type Props = {
  conversation: Conversation;
  viewerId: string;
  initial: Page<Message>;
};

export function MessageThread({ conversation, viewerId, initial }: Props) {
  const other = conversation.other_participant;

  // messages are stored newest-first internally so paging older is a simple
  // append; render reverses to "oldest first → newest at bottom" Messenger
  // idiom.
  const [messages, setMessages] = useState<Message[]>(initial.items);
  const [hasMoreOlder, setHasMoreOlder] = useState<boolean>(initial.has_more);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Refs for autoscroll + composer height management.
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Reversed view used by the render — oldest at top, newest at bottom.
  const ordered = useMemo(() => [...messages].reverse(), [messages]);

  // Autoscroll to bottom on initial mount + whenever a NEW newest-message id
  // appears (own send OR polled-in remote message). Doesn't fire on
  // load-more-older because that prepends to the rendered list at the top.
  const newestId = messages[0]?.id ?? null;
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newestId]);

  // Auto-grow textarea — pure DOM, no measure hook needed.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, TEXTAREA_MAX_PX)}px`;
  }, [draft]);

  // Polling — pull the latest page and merge any new (newest-first) rows
  // into local state. Naive but cheap; the 5s cadence is fine for a 1-to-1
  // chat MVP. Realtime swap is a Phase 2 polish.
  useEffect(() => {
    let cancelled = false;

    const tick = async () => {
      if (document.hidden) return; // pause when tab not focused
      try {
        const page = await listMessages(conversation.id, {
          limit: PAGE_SIZE,
          offset: 0,
        });
        if (cancelled) return;
        setMessages((prev) => mergeNewer(prev, page.items));
      } catch {
        // Swallow — next tick recovers.
      }
    };

    const timer = setInterval(tick, POLL_INTERVAL_MS);
    const onFocus = () => void tick();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [conversation.id]);

  const onLoadMore = async () => {
    if (loadingMore || !hasMoreOlder) return;
    setLoadingMore(true);
    try {
      const page = await listMessages(conversation.id, {
        limit: PAGE_SIZE,
        offset: messages.length,
      });
      // Older messages → append at the end of newest-first storage.
      setMessages((prev) => [...prev, ...page.items]);
      setHasMoreOlder(page.has_more);
    } catch {
      // No retry UI in v1 — the button stays clickable.
    } finally {
      setLoadingMore(false);
    }
  };

  const onSend = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);

    // Optimistic temp message — id prefix lets us swap it for the server row.
    const tempId = `tmp-${Date.now()}`;
    const tempMsg: Message = {
      id: tempId,
      conversation_id: conversation.id,
      sender: {
        id: viewerId,
        full_name: "",
        school: null,
        avatar_url: null,
      } as AuthorMini,
      body,
      read_at: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [tempMsg, ...prev]);
    setDraft("");

    try {
      const real = await sendMessage(conversation.id, body);
      setMessages((prev) => prev.map((m) => (m.id === tempId ? real : m)));
    } catch (err) {
      // Roll back the optimistic insert and surface the error.
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setDraft(body);
      const message =
        err instanceof Error ? err.message : "Échec de l’envoi du message.";
      setError(message);
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void onSend();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem-4rem)] lg:h-[calc(100vh-2rem)]">
      {/* Header */}
      <header className="flex items-center gap-3 px-4 py-3 border-b border-border bg-bg/80 backdrop-blur-sm">
        <Link
          href="/app/messages"
          className="lg:hidden -ml-2 p-2 rounded-full text-text-muted hover:text-white hover:bg-white/5 transition-colors"
          aria-label="Retour à la messagerie"
        >
          <ChevronLeft className="w-5 h-5" />
        </Link>
        <Link
          href={`/app/profile/${other.id}`}
          className="flex items-center gap-3 min-w-0 hover:opacity-90 transition-opacity"
        >
          <Avatar profile={other} size={40} textClassName="text-sm" />
          <div className="min-w-0">
            <p className="text-body font-semibold text-white truncate">
              {other.full_name}
            </p>
            {other.school && (
              <p className="text-caption text-text-muted truncate">
                {other.school}
              </p>
            )}
          </div>
        </Link>
      </header>

      {/* Body */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-2"
      >
        {hasMoreOlder && (
          <div className="text-center pb-2">
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="text-caption text-text-muted hover:text-white disabled:opacity-50 transition-colors"
            >
              {loadingMore
                ? "Chargement…"
                : "Afficher les messages plus anciens"}
            </button>
          </div>
        )}

        {ordered.length === 0 ? (
          <div className="text-center text-text-muted text-body py-12">
            Pas encore de message. Lance la conversation !
          </div>
        ) : (
          ordered.map((m, i) => {
            const own = m.sender.id === viewerId;
            const prev = i > 0 ? ordered[i - 1] : null;
            const groupStart = !prev || prev.sender.id !== m.sender.id;
            return (
              <Bubble
                key={m.id}
                message={m}
                own={own}
                showAvatar={!own && groupStart}
                other={other}
              />
            );
          })
        )}
        <div ref={bottomRef} aria-hidden />
      </div>

      {/* Composer */}
      <footer className="border-t border-border bg-bg/80 backdrop-blur-sm px-3 py-3">
        {error && (
          <p className="text-caption text-red-400 mb-2 px-1">{error}</p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Écris un message…"
            rows={1}
            maxLength={4000}
            className="textarea flex-1 resize-none min-h-[44px] py-2.5"
            aria-label="Message"
          />
          <button
            type="button"
            onClick={() => void onSend()}
            disabled={sending || draft.trim().length === 0}
            aria-label="Envoyer"
            className="btn-primary h-11 px-4 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1.5 px-1 text-[11px] text-text-muted">
          Entrée pour envoyer · Maj + Entrée pour aller à la ligne
        </p>
      </footer>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   Bubble — one message row. Right-aligned + teal for own, left-aligned +
   surface for the other party. Avatar only renders on the first message of
   a same-sender group to avoid the "comb of avatars" pattern.
 ────────────────────────────────────────────────────────────────────────── */
function Bubble({
  message,
  own,
  showAvatar,
  other,
}: {
  message: Message;
  own: boolean;
  showAvatar: boolean;
  other: AuthorMini;
}) {
  return (
    <div
      className={`flex items-end gap-2 ${
        own ? "justify-end" : "justify-start"
      }`}
    >
      {!own && (
        <div className="w-8 shrink-0">
          {showAvatar ? (
            <Avatar profile={other} size={32} textClassName="text-[11px]" />
          ) : null}
        </div>
      )}
      <div
        className={`group max-w-[78%] sm:max-w-[68%] rounded-2xl px-3.5 py-2 ${
          own
            ? "bg-primary text-bg rounded-br-md"
            : "bg-surface text-text rounded-bl-md"
        }`}
        title={new Date(message.created_at).toLocaleString("fr-FR")}
      >
        <p className="text-body whitespace-pre-wrap break-words">
          {message.body}
        </p>
        <p
          className={`mt-0.5 text-[10px] tabular-nums ${
            own ? "text-bg/70" : "text-text-muted"
          }`}
        >
          {hourMinute(message.created_at)}
          {own && message.read_at && (
            <span className="ml-1" aria-label="Lu">
              · Lu
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

/** Merge a freshly-polled "newest-first" page into the local state, keeping
 *  optimistic temp rows visible and avoiding duplicate ids. The local copy is
 *  newest-first, so a new row from the server lands at the head.
 */
function mergeNewer(prev: Message[], polled: Message[]): Message[] {
  // Build an id → polled-message map for O(1) replace of existing rows
  // (covers `read_at` updates from the other side).
  const polledById = new Map(polled.map((m) => [m.id, m]));
  const seen = new Set<string>();
  const out: Message[] = [];

  // First pass: walk previous state, replacing rows the server has fresher
  // copies of. Preserve `tmp-*` optimistic rows the server doesn't know yet.
  for (const m of prev) {
    if (polledById.has(m.id)) {
      out.push(polledById.get(m.id)!);
      seen.add(m.id);
    } else {
      out.push(m);
    }
  }
  // Second pass: prepend any polled rows we hadn't seen yet (genuinely new).
  const fresh = polled.filter((m) => !seen.has(m.id));
  return [...fresh, ...out];
}

function hourMinute(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
