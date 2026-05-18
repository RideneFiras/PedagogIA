"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Mail } from "lucide-react";

import { unreadMessagesCount } from "@/lib/api/client";

/* ─────────────────────────────────────────────────────────────────────────────
 * <MessagesBell> — visual mirror of <NotificationsBell> (Phase 1.5.F) for
 * direct messages (Phase 1.5.I).
 *
 * CLAUDE.md §1 sentence-form rule applies here too: the indicator is a dot,
 * never a numeric badge.  The bell is rendered in three slots:
 *   - "sidebar"    : desktop sidebar nav-row.
 *   - "mobile-tab" : reserved for a future bottom-tab placement IF the slot
 *                    count ever expands (currently 4-slot locked — see below).
 *   - "topbar"     : mobile top-bar icon (this is the v1.5.I mobile entry
 *                    point — the bottom tab bar is locked at 4 slots per
 *                    owner decision, so Messages lives in the top bar).
 *
 * Polls `GET /me/conversations/unread-count` every 30s and on window focus.
 * Same trade-offs as the notifications bell: cheap partial-index-backed
 * count, sub-minute freshness, no battery drain. Realtime swap is a Phase 2
 * polish — listen on `public.messages` filtered by recipient (via a
 * conversation participants subquery).
 * ────────────────────────────────────────────────────────────────────────── */

const POLL_INTERVAL_MS = 30_000;

type Props = {
  variant?: "sidebar" | "mobile-tab" | "topbar";
};

export function MessagesBell({ variant = "sidebar" }: Props) {
  const pathname = usePathname();
  const active = pathname.startsWith("/app/messages");
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const tick = async () => {
      try {
        const res = await unreadMessagesCount();
        if (!cancelled) setHasUnread(res.count > 0);
      } catch {
        // Swallow — next tick will recover.
      }
    };

    void tick();
    timer = setInterval(tick, POLL_INTERVAL_MS);

    const onFocus = () => void tick();
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  // Optimistic clear once the user opens the messaging surface — the thread
  // page itself fires mark-on-read as a side effect of the messages GET, and
  // the next poll will confirm.
  useEffect(() => {
    if (active) setHasUnread(false);
  }, [active]);

  if (variant === "mobile-tab") {
    return (
      <Link
        href="/app/messages"
        className={`flex-1 flex flex-col items-center justify-center gap-1 transition-colors ${
          active ? "text-primary" : "text-text-muted hover:text-white"
        }`}
        aria-current={active ? "page" : undefined}
      >
        <span className="relative">
          <Mail className="w-6 h-6" strokeWidth={active ? 2.2 : 1.8} />
          {hasUnread && !active && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-bg"
            />
          )}
        </span>
        <span className="text-[11px] font-medium">Messages</span>
        {hasUnread && !active && (
          <span className="sr-only">Tu as de nouveaux messages.</span>
        )}
      </Link>
    );
  }

  if (variant === "topbar") {
    return (
      <Link
        href="/app/messages"
        aria-label="Messagerie"
        className={`relative inline-flex items-center justify-center w-11 h-11 transition-colors ${
          active ? "text-primary" : "text-text hover:text-white"
        }`}
      >
        <Mail className="w-5 h-5" strokeWidth={1.8} />
        {hasUnread && !active && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-bg"
          />
        )}
        {hasUnread && !active && (
          <span className="sr-only">Tu as de nouveaux messages.</span>
        )}
      </Link>
    );
  }

  // Sidebar — matches the shape of the other sidebar <NavLink>s.
  return (
    <Link
      href="/app/messages"
      className={`relative flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
        active
          ? "bg-surface-2 text-white border-l-2 border-primary pl-[14px]"
          : "text-text hover:bg-white/5 hover:text-white"
      }`}
      aria-current={active ? "page" : undefined}
    >
      <span className="relative inline-flex">
        <Mail
          className={`w-5 h-5 ${active ? "text-primary" : ""}`}
          strokeWidth={1.8}
        />
        {hasUnread && !active && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-bg"
          />
        )}
      </span>
      <span>Messagerie</span>
      {hasUnread && !active && (
        <span className="sr-only">Tu as de nouveaux messages.</span>
      )}
    </Link>
  );
}
