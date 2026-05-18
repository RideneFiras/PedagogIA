"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Newspaper,
  Users,
  User,
  Sparkles,
  HelpCircle,
  UserPlus,
  BookmarkPlus,
  ShieldCheck,
} from "lucide-react";

import { UserMenu } from "./UserMenu";
import { InviteColleagueButton } from "@/components/ui/InviteColleagueModal";
import { MessagesBell } from "@/features/messages/MessagesBell";
import { NotificationsBell } from "@/features/notifications/NotificationsBell";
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
 * Notifs is now active (Phase 1.5.F) — `<NotificationsBell>` polls the unread
 * count every 30s and renders a dot indicator (no number — sentence-form rule).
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
      {/* Brand mark — square icon + wordmark side-by-side. The original
          logo.png is a 1600×522 horizontal wordmark that squished badly
          when forced into the narrow sidebar slot; the new icon.svg is
          a purpose-built square brand mark. */}
      <div className="px-5 py-5 border-b border-border">
        <Link href="/app" className="inline-flex items-center gap-2.5" aria-label="Pedagog'IA — accueil">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={32} height={32} className="h-8 w-8 shrink-0" />
          <span className="font-display font-bold text-white text-[17px] tracking-tight">
            Pedagog<span className="text-primary">&apos;IA</span>
          </span>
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
            && !pathname.startsWith("/app/notifications")
            && !pathname.startsWith("/app/messages")
          }
        />
        <NavLink
          href="/app/enseignants"
          label="Enseignants"
          Icon={Users}
          active={pathname.startsWith("/app/enseignants")}
        />
        <MessagesBell variant="sidebar" />
        <NotificationsBell variant="sidebar" />
        <NavLink
          href="/app/profile"
          label="Profil"
          Icon={User}
          active={isActive("/app/profile")}
        />
      </nav>

      <div className="mx-5 my-2 border-t border-border" aria-hidden />

      {/* Smart Prep — Phase 2.A. The composer is the canonical entry point;
          this sidebar item stays an informational stub for v1 so a teacher
          who scans the nav can spot the feature. Click is intentionally a
          no-op (cursor-default) — the composer button is one screen away. */}
      <div className="px-3 pb-2">
        <div
          aria-disabled="true"
          title="Smart Prep est disponible dans le composer (bouton « Créer avec l'IA »)."
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-text-muted cursor-default"
        >
          <Sparkles className="w-5 h-5 text-primary" strokeWidth={1.8} />
          <div className="flex-1 min-w-0">
            <div className="text-white">Smart Prep</div>
            <div className="text-[11px] text-text-muted leading-tight">
              Disponible dans le composer.
            </div>
          </div>
        </div>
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

      {/* Administration — Phase 2.C. Only rendered for admins (`is_admin`
          on the viewer's profile). The backend gates every /admin/* route
          on `require_admin`, so a non-admin who URL-types their way to
          /app/admin still gets bounced server-side via the admin layout —
          this hide is purely the polite UI affordance. */}
      {profile.is_admin ? (
        <div className="px-3 pb-2">
          <NavLink
            href="/app/admin"
            label="Administration"
            Icon={ShieldCheck}
            active={pathname.startsWith("/app/admin")}
          />
        </div>
      ) : null}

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

