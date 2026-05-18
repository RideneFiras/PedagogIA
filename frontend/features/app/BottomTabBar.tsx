"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Newspaper, Users, User } from "lucide-react";

import { NotificationsBell } from "@/features/notifications/NotificationsBell";

/**
 * Mobile-only fixed bottom tab bar (< 1024 px). 4 slots, no center FAB
 * (per owner decision 2026-05-15). Order: Fil · Enseignants · Notifs · Profil.
 *
 * Notifs is active (Phase 1.5.F) — rendered via `<NotificationsBell variant="mobile-tab" />`
 * which polls the unread count every 30s and shows a red dot (no number —
 * sentence-form rule per CLAUDE.md §1). Active state: teal icon + teal label.
 * Tap target ≥ 44 px (bar is 64 px tall and each tab is 25 % of the screen
 * width).
 */

type LinkTab = {
  label: string;
  Icon: typeof Newspaper;
  href: string;
  match: (pathname: string) => boolean;
};

const linkTabs: LinkTab[] = [
  {
    label: "Fil",
    Icon: Newspaper,
    href: "/app",
    match: (p) =>
      p === "/app" ||
      (p.startsWith("/app/posts") && !p.startsWith("/app/profile")),
  },
  {
    label: "Enseignants",
    Icon: Users,
    href: "/app/enseignants",
    match: (p) => p.startsWith("/app/enseignants"),
  },
];

const profileTab: LinkTab = {
  label: "Profil",
  Icon: User,
  href: "/app/profile",
  match: (p) => p.startsWith("/app/profile"),
};

export function BottomTabBar() {
  const pathname = usePathname();
  const renderLink = (tab: LinkTab) => {
    const active = tab.match(pathname);
    return (
      <Link
        href={tab.href}
        className={`flex-1 flex flex-col items-center justify-center gap-1 transition-colors ${
          active ? "text-primary" : "text-text-muted hover:text-white"
        }`}
        aria-current={active ? "page" : undefined}
      >
        <tab.Icon className="w-6 h-6" strokeWidth={active ? 2.2 : 1.8} />
        <span className="text-[11px] font-medium">{tab.label}</span>
      </Link>
    );
  };

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/95 backdrop-blur-md border-t border-border"
      aria-label="Navigation mobile"
    >
      <ul className="grid grid-cols-4 h-16">
        {linkTabs.map((tab) => (
          <li key={tab.label} className="flex">
            {renderLink(tab)}
          </li>
        ))}
        <li className="flex">
          <NotificationsBell variant="mobile-tab" />
        </li>
        <li className="flex">{renderLink(profileTab)}</li>
      </ul>
    </nav>
  );
}
