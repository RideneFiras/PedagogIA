"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

import { api } from "@/lib/api/client";
import type { UnreadCount } from "@/types/api";

import { MessagesBell } from "@/features/messages/MessagesBell";

/**
 * Mobile-only sticky top bar (< 1024 px). Logo on the left, active
 * notifications bell on the right (Phase 1.5.F). The hamburger is
 * intentionally gone — primary navigation lives in the bottom tab bar.
 *
 * Mirrors the `<NotificationsBell>` polling shape (30s) but renders as a
 * compact icon-only button rather than a tab-bar slot — the bottom tab bar
 * already has its own notif slot, this is the redundancy needed when the
 * user scrolls past the bottom bar (covered by virtual keyboard, etc).
 *
 * 56 px tall. The shell adds matching top padding to the main content.
 */

const POLL_INTERVAL_MS = 30_000;

export function TopBar() {
  const pathname = usePathname();
  const active = pathname.startsWith("/app/notifications");
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await api<UnreadCount>("/me/notifications/unread-count", {
          auth: true,
        });
        if (!cancelled) setHasUnread(res.count > 0);
      } catch {
        // ignore — next poll will recover
      }
    };
    void tick();
    const timer = setInterval(tick, POLL_INTERVAL_MS);
    const onFocus = () => void tick();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  useEffect(() => {
    if (active) setHasUnread(false);
  }, [active]);

  return (
    <header
      className="lg:hidden fixed top-0 inset-x-0 z-40 bg-bg/90 backdrop-blur-md border-b border-border"
      aria-label="Barre supérieure"
    >
      <div className="flex items-center justify-between px-4 h-14">
        <Link href="/app" className="inline-flex items-center" aria-label="Pedagog'IA — accueil">
          <Image
            src="/logo.png"
            alt="Pedagog'IA"
            width={1600}
            height={522}
            className="h-7 w-auto"
            priority
          />
        </Link>
        <div className="flex items-center gap-1 -mr-2">
          {/* Phase 1.5.I — Messages bell. Bottom-tab bar is locked at
             4 slots, so the messaging surface lives in the top bar on
             mobile. Same polling shape as the notifications bell. */}
          <MessagesBell variant="topbar" />
          <Link
            href="/app/notifications"
            aria-label="Notifications"
            className={`relative p-2 transition-colors ${
              active ? "text-primary" : "text-text hover:text-white"
            }`}
          >
            <Bell className="w-5 h-5" strokeWidth={1.8} />
            {hasUnread && !active && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-bg"
              />
            )}
            {hasUnread && !active && (
              <span className="sr-only">Tu as de nouvelles notifications.</span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
