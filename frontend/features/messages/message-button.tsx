"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MessageCircle } from "lucide-react";

import { createConversation } from "@/lib/api/client";

/* ─────────────────────────────────────────────────────────────────────────────
 * <MessageButton> — "Message" CTA on a public profile (Phase 1.5.I).
 *
 * Sized to coexist with the existing `<FollowButton>` (Phase 1.5.E) so the
 * action row reads as a single cluster. On click, POST /conversations with
 * `other_id`, then navigate to /app/messages/{returned-id}. The endpoint is
 * idempotent — a repeat click from the same caller resolves to the existing
 * thread instead of creating a duplicate.
 *
 * Hidden by the caller for own-profile / anon viewers — this component
 * doesn't gate on that itself.
 * ────────────────────────────────────────────────────────────────────────── */

type Props = {
  otherId: string;
  className?: string;
};

export function MessageButton({ otherId, className = "" }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const conv = await createConversation(otherId);
      router.push(`/app/messages/${conv.id}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Impossible d’ouvrir la conversation.";
      setError(message);
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        aria-busy={loading || undefined}
        className={`btn-outline text-sm justify-center disabled:opacity-60 disabled:cursor-progress ${className}`}
      >
        <MessageCircle size={14} aria-hidden="true" />
        {loading ? "Ouverture…" : "Message"}
      </button>
      {error && (
        <p
          role="alert"
          className="text-caption text-red-400 mt-1 basis-full sm:basis-auto"
        >
          {error}
        </p>
      )}
    </>
  );
}
