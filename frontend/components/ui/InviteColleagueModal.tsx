"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UserPlus, Copy, Check, Share2, X } from "lucide-react";

type ButtonProps = {
  viewerId: string;
  /** Visual variant — "outline" lives inside the empty state. */
  variant?: "outline" | "primary";
  className?: string;
  /** Render the trigger as `children` instead of the default labelled button.
   *  Used by the sidebar where the trigger is styled like a nav item. */
  children?: React.ReactNode;
};

/* ─────────────────────────────────────────────────────────────────────────────
 * <InviteColleagueButton> — frontend-only stub for the "Inviter un collègue"
 * growth lever called out in FINDINGS §4 / §9.
 *
 * Lives in `components/ui/` because it's mounted from two places now: the feed
 * empty state and the desktop sidebar. Shape of the produced link:
 *   https://pedagogia.tn/?invite=<viewer_id>
 *
 * No backend involvement — the link is purely informational. The Web Share API
 * is used when available (mobile) with a clipboard fallback for desktop /
 * non-secure contexts. Future wave: persist invites + attribute new sign-ups.
 * ────────────────────────────────────────────────────────────────────────── */
export function InviteColleagueButton({
  viewerId,
  variant = "outline",
  className = "",
  children,
}: ButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {children ? (
        // Custom trigger (sidebar nav-style). The caller owns the visual.
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={className}
        >
          {children}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={[
            variant === "primary" ? "btn-primary" : "btn-outline",
            "text-sm min-h-[44px]",
            className,
          ].join(" ")}
        >
          <UserPlus className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
          Inviter un collègue
        </button>
      )}

      <AnimatePresence>
        {open && (
          <InviteModal viewerId={viewerId} onClose={() => setOpen(false)} />
        )}
      </AnimatePresence>
    </>
  );
}

function InviteModal({
  viewerId,
  onClose,
}: {
  viewerId: string;
  onClose: () => void;
}) {
  const inviteUrl = `https://pedagogia.tn/?invite=${encodeURIComponent(viewerId)}`;
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Native share where supported (mostly mobile); fall back to copy otherwise.
  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  // Close on Esc + lock body scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
      } else {
        // Non-secure context fallback.
        window.prompt("Copie ce lien :", inviteUrl);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copie ce lien :", inviteUrl);
    }
  };

  const nativeShare = async () => {
    if (!canNativeShare) return copy();
    try {
      setSharing(true);
      await navigator.share({
        title: "Rejoins-moi sur Pedagog'IA",
        text: "Une plateforme entre enseignants tunisiens. Rejoins-moi.",
        url: inviteUrl,
      });
    } catch {
      // User dismissed or share failed — silent.
    } finally {
      setSharing(false);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-modal-title"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-[61] mx-auto max-w-md card p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-3 right-3 inline-flex items-center justify-center w-9 h-9 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl border border-primary/30 bg-primary/10 text-primary mb-3">
          <UserPlus className="w-5 h-5" strokeWidth={1.8} aria-hidden="true" />
        </div>

        <h3 id="invite-modal-title" className="text-h2 text-white mb-1.5">
          Invite un collègue.
        </h3>
        <p className="text-body text-text-muted mb-4">
          Pedagog&apos;IA grandit avec les enseignants qui s&apos;y connectent. Partage
          ce lien — ton collègue te retrouvera après son inscription.
        </p>

        <label
          htmlFor="invite-url"
          className="block text-caption text-white/70 mb-1.5"
        >
          Ton lien d&apos;invitation
        </label>
        <div className="flex items-center gap-2 mb-4">
          <input
            id="invite-url"
            type="text"
            readOnly
            value={inviteUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="input flex-1 min-w-0 text-sm"
          />
          <button
            type="button"
            onClick={copy}
            aria-label="Copier le lien"
            className="shrink-0 inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-white/15 bg-white/[0.03] text-text hover:text-white hover:border-white/35 transition-colors"
          >
            {copied ? (
              <Check className="w-4 h-4 text-primary" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {canNativeShare ? (
          <button
            type="button"
            onClick={nativeShare}
            disabled={sharing}
            className="btn-primary w-full text-sm min-h-[44px]"
          >
            <Share2 className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            Partager…
          </button>
        ) : (
          <button
            type="button"
            onClick={copy}
            className="btn-primary w-full text-sm min-h-[44px]"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Lien copié
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                Copier le lien
              </>
            )}
          </button>
        )}
      </motion.div>
    </>
  );
}
