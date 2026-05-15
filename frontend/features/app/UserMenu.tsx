"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";

import { avatarGradient, initials } from "@/lib/utils/avatar";
import type { Profile } from "@/types/api";

type Props = {
  profile: Profile;
  onLogout: () => void;
  signingOut: boolean;
};

/**
 * Sidebar-foot user pill. Click the pill to open a small dropdown with
 * "Se déconnecter" — replaces the always-visible plain-text logout link
 * (FINDINGS §4: hide secondary destructive action behind a click).
 */
export function UserMenu({ profile, onLogout, signingOut }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="px-3 pb-4 pt-3 border-t border-border relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/5 transition-colors"
      >
        <span
          aria-hidden
          className="h-10 w-10 shrink-0 rounded-full text-sm flex items-center justify-center font-bold"
          style={{ background: avatarGradient(profile.id) }}
        >
          {initials(profile.full_name)}
        </span>
        <div className="min-w-0 flex-1 text-left">
          <div className="text-sm font-semibold text-white truncate">
            {profile.full_name}
          </div>
          {profile.school && (
            <div className="text-xs text-text-muted truncate">
              {profile.school}
            </div>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-text-muted shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          strokeWidth={1.8}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute bottom-full left-3 right-3 mb-2 rounded-xl border border-border bg-surface shadow-xl py-1 z-50"
        >
          <button
            type="button"
            role="menuitem"
            onClick={onLogout}
            disabled={signingOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-text hover:bg-white/5 hover:text-white transition-colors disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            <span>{signingOut ? "Déconnexion…" : "Se déconnecter"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
