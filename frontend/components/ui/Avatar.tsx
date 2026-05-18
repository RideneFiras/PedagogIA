"use client";

import Image from "next/image";

import { avatarGradient, initials } from "@/lib/utils/avatar";

/* ─────────────────────────────────────────────────────────────────────────────
 * <Avatar> — single source of truth for rendering a teacher's avatar.
 *
 * Prefers `profile.avatar_url` (Supabase Storage upload, rendered via
 * next/image so we get automatic format negotiation + lazy loading by default).
 * Falls back to the deterministic gradient + initials when `avatar_url` is null.
 * This component exists so swapping every avatar surface to support photos
 * doesn't drift — touching it here updates the feed, profile, comments,
 * sidebar, etc.
 *
 * next/image requires the host to be whitelisted under `images.remotePatterns`
 * in frontend/next.config.js — that's wired for `*.supabase.co/storage/v1/
 * object/public/avatars/**`. Don't render from any other origin without
 * updating the config first.
 * ────────────────────────────────────────────────────────────────────────── */
type Profile = {
  id: string;
  full_name: string;
  avatar_url: string | null;
};

type Props = {
  profile: Profile;
  /** Pixel size of the square — applied to both width + height. Default 40. */
  size?: number;
  /** Extra classes (e.g. `ring-4 ring-bg`, `shrink-0`). */
  className?: string;
  /** Tailwind font-size class for the initials fallback. Default `text-sm`. */
  textClassName?: string;
  /** Avatar is purely decorative when paired with a visible name — hide from SR. */
  ariaHidden?: boolean;
  /** Pass-through to next/image for above-the-fold renders (e.g. profile hero). */
  priority?: boolean;
};

export function Avatar({
  profile,
  size = 40,
  className = "",
  textClassName = "text-sm",
  ariaHidden = true,
  priority = false,
}: Props) {
  const dimensionStyle = { width: size, height: size } as const;

  if (profile.avatar_url) {
    return (
      <Image
        src={profile.avatar_url}
        alt={ariaHidden ? "" : profile.full_name}
        aria-hidden={ariaHidden || undefined}
        width={size}
        height={size}
        priority={priority}
        style={dimensionStyle}
        className={`rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden={ariaHidden || undefined}
      aria-label={ariaHidden ? undefined : profile.full_name}
      style={{ ...dimensionStyle, background: avatarGradient(profile.id) }}
      className={`avatar ${textClassName} ${className}`}
    >
      {initials(profile.full_name)}
    </span>
  );
}
