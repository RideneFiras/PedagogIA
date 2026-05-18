"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Newspaper,
  Users,
  Bell,
  User,
  Sparkles,
  HelpCircle,
  UserPlus,
  BookmarkPlus,
} from "lucide-react";

import { UserMenu } from "./UserMenu";
import { InviteColleagueButton } from "@/components/ui/InviteColleagueModal";
import type { Profile } from "@/types/api";

type Props = {
  profile: Profile;
  onLogout: () => void;
  signingOut: boolean;
};

/**
 * Desktop sidebar — ~260 px fixed column. Used only at lg+ (≥1024px).
 *
 * Primary nav mirrors the mobile bottom tab bar (Fil · Enseignants · Notifs · Profil).
 * Enseignants + Notifs are Phase 1.5 stubs with a "bientôt" pill — disabled.
 * The AI item ("Smart Prep") is a placeholder per FINDINGS §9 / owner direction.
 */
export function Sidebar({ profile, onLogout, signingOut }: Props) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/app" ? pathname === "/app" : pathname.startsWith(href);

  return (
    <aside
      className="hidden lg:flex w-[260px] shrink-0 flex-col border-r border-border bg-bg/60 backdrop-blur-sm sticky top-0 h-screen"
      aria-label="Navigation principale"
    >
      {/* Logo — full opacity, generous padding (fixes FINDINGS §4: previous opacity made it look broken) */}
      <div className="px-5 py-5 border-b border-border">
        <Link href="/app" className="inline-flex items-center" aria-label="Pedagog'IA — accueil">
          <Image
            src="/logo.png"
            alt="Pedagog'IA"
            width={1600}
            height={522}
            className="h-9 w-auto"
            priority
          />
        </Link>
      </div>

      {/* Primary nav */}
      <nav className="px-3 pt-5 pb-3 space-y-1" aria-label="Navigation">
        <NavLink
          href="/app"
          label="Fil"
          Icon={Newspaper}
          active={
            isActive("/app")
            && !pathname.startsWith("/app/profile")
            && !pathname.startsWith("/app/help")
            && !pathname.startsWith("/app/drafts")
            && !pathname.startsWith("/app/enseignants")
          }
        />
        <NavLink
          href="/app/enseignants"
          label="Enseignants"
          Icon={Users}
          active={pathname.startsWith("/app/enseignants")}
        />
        <NavLinkStub label="Notifs" Icon={Bell} />
        <NavLink
          href="/app/profile"
          label="Profil"
          Icon={User}
          active={isActive("/app/profile")}
        />
      </nav>

      <div className="mx-5 my-2 border-t border-border" aria-hidden />

      {/* AI placeholder — owner-confirmed (FINDINGS §9). Disabled, tooltip via title. */}
      <div className="px-3 pb-2">
        <button
          type="button"
          disabled
          title="Bientôt disponible — fiche, quiz, exercices générés par IA."
          aria-disabled="true"
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-text-muted cursor-not-allowed opacity-70"
        >
          <Sparkles className="w-5 h-5 text-primary" strokeWidth={1.8} />
          <span>Smart Prep</span>
          <span className="ml-auto text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-primary/15 text-primary">
            bientôt
          </span>
        </button>
      </div>

      {/* Inviter un collègue — persistent growth lever (FINDINGS §4 / §9).
          Same modal that the feed empty state opens, reachable any time. */}
      <div className="px-3 pb-2">
        <InviteColleagueButton
          viewerId={profile.id}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-text hover:bg-white/5 hover:text-white transition-all text-left"
        >
          <UserPlus className="w-5 h-5 text-primary" strokeWidth={1.8} aria-hidden="true" />
          <span>Inviter un collègue</span>
        </InviteColleagueButton>
      </div>

      {/* Brouillons — author-private list (Phase 1.5.J). Sits between the
          growth lever and the help nav so it reads as a personal-utility
          item, not a primary navigation slot. Same icon as the composer's
          "Enregistrer comme brouillon" button for consistency. */}
      <div className="px-3 pb-2">
        <NavLink
          href="/app/drafts"
          label="Brouillons"
          Icon={BookmarkPlus}
          active={pathname === "/app/drafts"}
        />
      </div>

      {/* Secondary nav — pushed near the bottom but above the user pill */}
      <nav className="px-3 pt-2 pb-3 mt-auto space-y-1" aria-label="Aide et support">
        <NavLink
          href="/app/help"
          label="Aide"
          Icon={HelpCircle}
          active={isActive("/app/help")}
          subtle
        />
      </nav>

      <UserMenu profile={profile} onLogout={onLogout} signingOut={signingOut} />
    </aside>
  );
}

function NavLink({
  href,
  label,
  Icon,
  active,
  subtle = false,
}: {
  href: string;
  label: string;
  Icon: typeof Newspaper;
  active: boolean;
  subtle?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`relative flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
        active
          ? "bg-surface-2 text-white border-l-2 border-primary pl-[14px]"
          : subtle
            ? "text-text-muted hover:bg-white/5 hover:text-white"
            : "text-text hover:bg-white/5 hover:text-white"
      }`}
      aria-current={active ? "page" : undefined}
    >
      <Icon
        className={`w-5 h-5 ${active ? "text-primary" : ""}`}
        strokeWidth={1.8}
      />
      <span>{label}</span>
    </Link>
  );
}

function NavLinkStub({
  label,
  Icon,
}: {
  label: string;
  Icon: typeof Newspaper;
}) {
  return (
    <button
      type="button"
      disabled
      aria-disabled="true"
      title="Bientôt disponible"
      className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-text-muted cursor-not-allowed opacity-70"
    >
      <Icon className="w-5 h-5" strokeWidth={1.8} />
      <span>{label}</span>
      <span className="ml-auto text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-white/10 text-text-muted">
        bientôt
      </span>
    </button>
  );
}
