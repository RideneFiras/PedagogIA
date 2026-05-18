"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, ChevronLeft } from "lucide-react";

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

/**
 * Phase 1.5.K — "deep route" detection. On these routes we render a
 * `ChevronLeft` "retour" affordance LEFT of the logo and the logo
 * becomes a smaller secondary affordance. The native browser back gesture
 * still works — this is purely a visible affordance for users who haven't
 * learned the gesture yet. We don't intercept history.
 *
 * Root-ish routes (Fil, profil/me, settings hubs, listing pages) keep the
 * logo alone so the chrome stays calm where there's nothing to go back to.
 */
function isDeepRoute(pathname: string): boolean {
  // Post detail (/app/posts/[id]) — but NOT /app/posts root (doesn't exist).
  if (/^\/app\/posts\/[^/]+/.test(pathname)) return true;
  // Other-teacher profiles, not own profile root.
  if (/^\/app\/profile\/[^/]+/.test(pathname)) return true;
  // Profile edit is a sub-page of /app/profile.
  if (pathname.startsWith("/app/profile/edit")) return true;
  // Single conversation thread.
  if (/^\/app\/messages\/[^/]+/.test(pathname)) return true;
  // Drafts list + notifications list + enseignants are reachable from the
  // bottom tab bar / sidebar — back from there should go to /app, which is
  // what router.back() does most of the time anyway.
  if (pathname.startsWith("/app/drafts")) return true;
  if (pathname.startsWith("/app/enseignants")) return true;
  if (pathname.startsWith("/app/notifications")) return true;
  return false;
}

export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const active = pathname.startsWith("/app/notifications");
  const [hasUnread, setHasUnread] = useState(false);
  const deep = isDeepRoute(pathname);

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
      <div className="flex items-center justify-between px-2 h-14">
        <div className="flex items-center gap-1 -ml-1">
          {deep && (
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Retour"
              className="inline-flex items-center justify-center w-11 h-11 text-text hover:text-white transition-colors"
            >
              <ChevronLeft className="w-6 h-6" strokeWidth={1.8} />
            </button>
          )}
          <Link
            href="/app"
            className={`inline-flex items-center gap-2 ${deep ? "px-1" : "px-2"}`}
            aria-label="Pedagog'IA — accueil"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={28} height={28} className="h-7 w-7 shrink-0" />
            <span className="font-display font-bold text-white text-[15px] tracking-tight">
              Pedagog<span className="text-primary">&apos;IA</span>
            </span>
          </Link>
        </div>
        <div className="flex items-center gap-1 -mr-1">
          {/* Phase 1.5.I — Messages bell. Bottom-tab bar is locked at
             4 slots, so the messaging surface lives in the top bar on
             mobile. Same polling shape as the notifications bell. */}
          <MessagesBell variant="topbar" />
          <Link
            href="/app/notifications"
            aria-label="Notifications"
            className={`relative inline-flex items-center justify-center w-11 h-11 transition-colors ${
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
