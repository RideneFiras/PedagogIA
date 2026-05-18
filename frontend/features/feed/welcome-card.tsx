"use client";

import { useEffect, useState } from "react";
import { X, PenLine, Filter } from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";

const STORAGE_KEY = "pedagogia.welcome.dismissed";

type Props = {
  firstName: string;
  /** Used for the avatar gradient seed + initials fallback. */
  fullName: string;
  /** Viewer id — seeds the gradient when avatarUrl is null. */
  viewerId: string;
  /** Uploaded photo URL if available — overrides the gradient. */
  avatarUrl: string | null;
};

/* ─────────────────────────────────────────────────────────────────────────────
 * <WelcomeCard> — single dismissable welcome panel at the top of the feed for
 * first-time users. Lighter than a multi-step tour (FINDINGS §4 🟡): one warm
 * card, two bullets, one ✕. Dismiss state lives in localStorage only — no
 * cookies, no backend.
 *
 * SSR strategy: we render `null` until a client-side `useEffect` reads the flag
 * and sets `visible`. Avoids the flash where the SSR'd card appears for a frame
 * before being torn down by the dismiss-state check. The tradeoff is the card
 * appears slightly after first paint for new users — acceptable for a once-only
 * surface, and avoids layout shift inside the feed.
 * ────────────────────────────────────────────────────────────────────────── */
export function WelcomeCard({ firstName, fullName, viewerId, avatarUrl }: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const dismissed = window.localStorage.getItem(STORAGE_KEY) === "1";
      if (!dismissed) setVisible(true);
    } catch {
      // localStorage blocked (private mode etc.) — fail closed: don't show.
    }
  }, []);

  const dismiss = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Silent — UI still hides locally.
    }
    setVisible(false);
  };

  if (!visible) return null;

  const greetingName = firstName.trim() || "à toi";

  return (
    <section
      aria-labelledby="welcome-card-title"
      className="card relative p-5 pr-12 border-primary/25"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fermer"
        className="absolute top-2 right-2 inline-flex items-center justify-center w-11 h-11 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors"
      >
        <X className="w-5 h-5" aria-hidden="true" />
      </button>

      <div className="flex items-start gap-3 mb-3">
        <Avatar
          profile={{
            id: viewerId,
            full_name: fullName || firstName || "?",
            avatar_url: avatarUrl,
          }}
          size={44}
          textClassName="text-sm"
        />
        <div className="min-w-0">
          <h2 id="welcome-card-title" className="text-h2 text-white">
            Bienvenue {greetingName}.
          </h2>
          <p className="text-body text-text-muted mt-1">
            Partage ta première fiche, ou explore ce que d&apos;autres
            enseignants publient.
          </p>
        </div>
      </div>

      <ul className="space-y-2.5 mt-3">
        <li className="flex items-start gap-3 text-body text-text">
          <span
            className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-lg border border-primary/30 bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <PenLine className="w-4 h-4" strokeWidth={1.8} />
          </span>
          <span>
            Écris ta fiche, choisis matière + niveau, publie.
          </span>
        </li>
        <li className="flex items-start gap-3 text-body text-text">
          <span
            className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-lg border border-primary/30 bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Filter className="w-4 h-4" strokeWidth={1.8} />
          </span>
          <span>
            Filtre par matière, niveau ou région pour trouver ce qui
            t&apos;inspire.
          </span>
        </li>
      </ul>
    </section>
  );
}
