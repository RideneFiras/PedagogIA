"use client";

import { useState } from "react";
import { Share2, Check, Link2 } from "lucide-react";

type Props = {
  postId: string;
  postTitle?: string;
  compact?: boolean;
};

/**
 * Share entry-point.
 *
 * Prefers the native Web Share API (`navigator.share`) when available so we
 * tap into the OS share sheet on mobile. Falls back to `navigator.clipboard`
 * → copies the canonical URL and flips into a "Lien copié" state for ~2 s.
 * Last-resort fallback is a `window.prompt` so non-secure contexts still work.
 */
export function ShareButton({ postId, postTitle, compact = false }: Props) {
  const [copied, setCopied] = useState(false);

  const onShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/app/posts/${postId}`;

    // Web Share API — mobile-first path.
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: postTitle ?? "Pedagog'IA",
          url,
        });
        return;
      } catch {
        // user cancelled or API failed — fall through to clipboard copy.
      }
    }

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        window.prompt("Copie ce lien :", url);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copie ce lien :", url);
    }
  };

  return (
    <button
      type="button"
      onClick={onShare}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all min-h-[44px] sm:min-h-0 ${
        copied
          ? "text-primary bg-primary/10"
          : "text-text-muted hover:text-white hover:bg-white/5"
      }`}
      aria-live="polite"
    >
      {copied ? (
        <Check className="w-4 h-4" />
      ) : (
        <Share2 className="w-4 h-4" />
      )}
      {!compact && <span>{copied ? "Lien copié" : "Partager"}</span>}
    </button>
  );
}

/* Tiny re-export so older imports of <LinkIcon> from this file keep working. */
export { Link2 };
