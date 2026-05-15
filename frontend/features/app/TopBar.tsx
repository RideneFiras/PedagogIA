"use client";

import Link from "next/link";
import Image from "next/image";
import { Bell } from "lucide-react";

/**
 * Mobile-only sticky top bar (< 1024 px). Logo on the left at full opacity,
 * disabled notifications bell on the right. The hamburger is intentionally
 * gone — primary navigation now lives in the bottom tab bar.
 *
 * 56 px tall. The shell adds matching top padding to the main content.
 */
export function TopBar() {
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
        <button
          type="button"
          disabled
          aria-disabled="true"
          aria-label="Notifications — bientôt"
          title="Bientôt"
          className="relative p-2 -mr-2 text-text-muted cursor-not-allowed"
        >
          <Bell className="w-5 h-5" strokeWidth={1.8} />
        </button>
      </div>
    </header>
  );
}
