"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { signOut } from "@/features/auth/signin";
import type { Profile } from "@/types/api";

import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { BottomTabBar } from "./BottomTabBar";

type Props = {
  profile: Profile;
  children: React.ReactNode;
};

/**
 * Authenticated app shell.
 *
 * Layout:
 *   - Desktop (≥1024 px): 3 columns — Sidebar (260 px) · center (max 720 px) · right-rail (320 px).
 *   - Mobile  (<1024 px): TopBar (sticky, 56 px) → content (full width, padded) → BottomTabBar (fixed, 64 px).
 *
 * The right-rail is an EMPTY structural slot (per owner decision 2026-05-15).
 * Wave 2 leaf agents will populate it per-page — either by lifting this to a
 * React Context, by introducing a parallel-routes `@rail` segment, or by exposing
 * a setter on a server-side slot. The simplest path today is leaving the column
 * reserved so nothing visually shifts when content lands. Do NOT ship rail content here.
 */
export function AppShell({ profile, children }: Props) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const onLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    await signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-bg text-white flex">
      {/* Desktop left column */}
      <Sidebar profile={profile} onLogout={onLogout} signingOut={signingOut} />

      {/* Mobile sticky header (lg:hidden inside) */}
      <TopBar />

      {/* Center + right-rail wrapper.
          On desktop we render a 2-column grid so the rail can sit beside the
          main column without a max-width container fighting for room. */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 lg:px-8 lg:py-8">
          {/* Center — page content. pt-14 reserves space for the sticky mobile TopBar.
              pb-20 keeps content above the BottomTabBar. lg:p-* resets those for desktop. */}
          <main className="min-w-0 pt-14 pb-20 px-4 lg:p-0 lg:pt-0 lg:pb-0">
            <div className="mx-auto w-full lg:max-w-[720px]">{children}</div>
          </main>

          {/* Right-rail — RESERVED EMPTY SLOT. Wave 2 will inject content here. */}
          <aside
            aria-label="Volet contextuel"
            className="hidden lg:block w-[320px]"
            data-rail-slot="reserved"
          >
            {/* intentionally empty — wave 2 leaf agents populate per page */}
          </aside>
        </div>
      </div>

      {/* Mobile bottom tab bar (lg:hidden inside) */}
      <BottomTabBar />
    </div>
  );
}
