"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Newspaper, Users, Bell, User } from "lucide-react";

/**
 * Mobile-only fixed bottom tab bar (< 1024 px). 4 slots, no center FAB
 * (per owner decision 2026-05-15). Order: Fil · Enseignants · Notifs · Profil.
 *
 * Enseignants + Notifs are Phase 1.5 stubs (rendered as disabled buttons).
 * Active state: teal icon + teal label. Tap target ≥ 44 px (bar is 64 px tall
 * and each tab is 25 % of the screen width).
 */

type TabConfig = {
  label: string;
  Icon: typeof Newspaper;
  href?: string;
  match?: (pathname: string) => boolean;
  stub?: boolean;
};

const tabs: TabConfig[] = [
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
  { label: "Notifs", Icon: Bell, stub: true },
  {
    label: "Profil",
    Icon: User,
    href: "/app/profile",
    match: (p) => p.startsWith("/app/profile"),
  },
];

export function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/95 backdrop-blur-md border-t border-border"
      aria-label="Navigation mobile"
    >
      <ul className="grid grid-cols-4 h-16">
        {tabs.map((tab) => {
          const active = tab.href && tab.match ? tab.match(pathname) : false;
          return (
            <li key={tab.label} className="flex">
              {tab.stub ? (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Bientôt disponible"
                  className="flex-1 flex flex-col items-center justify-center gap-1 text-text-muted cursor-not-allowed opacity-70"
                >
                  <tab.Icon className="w-6 h-6" strokeWidth={1.8} />
                  <span className="text-[11px] font-medium">{tab.label}</span>
                </button>
              ) : (
                <Link
                  href={tab.href!}
                  className={`flex-1 flex flex-col items-center justify-center gap-1 transition-colors ${
                    active ? "text-primary" : "text-text-muted hover:text-white"
                  }`}
                  aria-current={active ? "page" : undefined}
                >
                  <tab.Icon className="w-6 h-6" strokeWidth={active ? 2.2 : 1.8} />
                  <span className="text-[11px] font-medium">{tab.label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
