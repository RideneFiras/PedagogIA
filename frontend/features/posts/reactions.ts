// Reaction kind metadata — single source of truth for emojis + French labels.
// Mirrors the Postgres enum `public.reaction_kind` (migration 0006) and the
// backend `ReactionKind` Literal in `app/modules/likes/schemas.py`. Keep all
// three in sync when adding or renaming a kind.

import type { ReactionKind } from "@/types/api";

export const REACTION_KINDS: readonly ReactionKind[] = [
  "like",
  "heart",
  "bravo",
  "inspiring",
  "same",
  "applause",
] as const;

export const REACTION_META: Record<
  ReactionKind,
  { emoji: string; label: string }
> = {
  like: { emoji: "👍", label: "J'aime" },
  heart: { emoji: "❤️", label: "Adore" },
  bravo: { emoji: "🎓", label: "Bravo" },
  inspiring: { emoji: "💡", label: "Inspirant" },
  same: { emoji: "🤝", label: "J'enseigne pareil" },
  applause: { emoji: "👏", label: "Applaudissements" },
};

/** Default reaction when a teacher taps the main button without picking. */
export const DEFAULT_REACTION: ReactionKind = "like";

/** Sum of all kinds in a summary. Tolerates `undefined` (legacy payload). */
export function totalReactions(
  summary: Record<string, number> | null | undefined,
): number {
  if (!summary) return 0;
  let total = 0;
  for (const v of Object.values(summary)) total += v;
  return total;
}

/** Top-N kinds by count, in descending order. Ties broken by REACTION_KINDS order. */
export function topReactionKinds(
  summary: Record<string, number> | null | undefined,
  n: number,
): ReactionKind[] {
  if (!summary) return [];
  const order = new Map(REACTION_KINDS.map((k, i) => [k, i]));
  const entries = (Object.entries(summary) as [string, number][])
    .filter(([k, v]) => order.has(k as ReactionKind) && v > 0)
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return (order.get(a[0] as ReactionKind) ?? 99) - (order.get(b[0] as ReactionKind) ?? 99);
    });
  return entries.slice(0, n).map(([k]) => k as ReactionKind);
}
