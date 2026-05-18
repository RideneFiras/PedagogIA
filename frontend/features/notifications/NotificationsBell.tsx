"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

import { api } from "@/lib/api/client";
import type { UnreadCount } from "@/types/api";

/* ─────────────────────────────────────────────────────────────────────────────
 * <NotificationsBell> — sidebar nav-item-shaped link with a dot indicator.
 *
 * CLAUDE.md §1: notification copy is rendered as sentences, never as numeric
 * badges. The bell may show an unread INDICATOR (a small red dot), but the
 * count itself NEVER appears in copy — neither here nor on the page.
 *
 * Polls `GET /me/notifications/unread-count` every `POLL_INTERVAL_MS` (30s).
 * 30s was chosen as a balance between freshness ("she just liked my post, I
 * see it within the minute") and battery / backend pressure (one cheap
 * partial-index-backed COUNT per minute is fine; sub-10s polling would be).
 * If/when we move to Supabase Realtime (Phase 2 polish), the polling
 * disappears in favour of a `realtime.channel` subscription on the
 * `public.notifications` table filtered by `recipient_id`.
 *
 * On the notifications page itself (`pathname.startsWith('/app/notifications')`)
 * the dot doesn't render — you're already looking at the list, the indicator
 * is redundant.
 * ────────────────────────────────────────────────────────────────────────── */

const POLL_INTERVAL_MS = 30_000;

type Props = {
  /** Mobile variant renders as a tab-bar slot; desktop as a sidebar row. */
  variant?: "sidebar" | "mobile-tab";
};

export function NotificationsBell({ variant = "sidebar" }: Props) {
  const pathname = usePathname();
  const active = pathname.startsWith("/app/notifications");
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const tick = async () => {
      try {
        const res = await api<UnreadCount>("/me/notifications/unread-count", {
          auth: true,
        });
        if (!cancelled) {
          // The boolean is the only piece of state we surface to copy — the
          // raw count never goes on screen (sentence-form rule).
          setHasUnread(res.count > 0);
        }
      } catch {
        // Swallow — a transient fetch failure shouldn't blank the bell.
        // The next tick will recover.
      }
    };

    void tick();
    timer = setInterval(tick, POLL_INTERVAL_MS);

    // Also refresh when the tab regains focus — common pattern with polled
    // counters; users expect "I switched back to this tab, the dot is fresh".
    const onFocus = () => void tick();
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  // Once the user opens the notifications page, optimistically clear the dot
  // — the page itself will fire `read-all` and the next poll will confirm.
  useEffect(() => {
    if (active) setHasUnread(false);
  }, [active]);

  if (variant === "mobile-tab") {
    return (
      <Link
        href="/app/notifications"
        className={`flex-1 flex flex-col items-center justify-center gap-1 transition-colors ${
          active ? "text-primary" : "text-text-muted hover:text-white"
        }`}
        aria-current={active ? "page" : undefined}
      >
        <span className="relative">
          <Bell className="w-6 h-6" strokeWidth={active ? 2.2 : 1.8} />
          {hasUnread && !active && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-bg"
            />
          )}
        </span>
        <span className="text-[11px] font-medium">Notifs</span>
        {hasUnread && !active && (
          <span className="sr-only">Tu as de nouvelles notifications.</span>
        )}
      </Link>
    );
  }

  // Sidebar variant — matches the shape of the other sidebar <NavLink>s so
  // alignment stays clean.
  return (
    <Link
      href="/app/notifications"
      className={`relative flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
        active
          ? "bg-surface-2 text-white border-l-2 border-primary pl-[14px]"
          : "text-text hover:bg-white/5 hover:text-white"
      }`}
      aria-current={active ? "page" : undefined}
    >
      <span className="relative inline-flex">
        <Bell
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
      <span>Notifs</span>
      {hasUnread && !active && (
        <span className="sr-only">Tu as de nouvelles notifications.</span>
      )}
    </Link>
  );
}
