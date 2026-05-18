"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";

import { REACTION_KINDS, REACTION_META } from "@/features/posts/reactions";
import type { ReactionKind } from "@/types/api";

type Props = {
  open: boolean;
  /** Called when the user picks a reaction. */
  onPick: (kind: ReactionKind) => void;
  /** Called on outside-click or Esc. */
  onDismiss: () => void;
  /** Optional anchor offset class — e.g. `bottom-full mb-2 left-0`. */
  className?: string;
};

/**
 * Facebook-style horizontal reaction picker. Six emoji buttons in a row.
 *
 * Open / close is fully owned by the parent (which detects long-press or
 * hover) — this component renders only when `open` is true and exits with a
 * gentle scale + fade. Outside-click and Esc both call `onDismiss`.
 *
 * Touch targets are 44 × 44 px (CLAUDE.md §1 audience rule). Each button has
 * a French aria-label + native title tooltip; the v1 hover label is the
 * `title` attribute because adding a custom tooltip primitive is out of scope
 * for this chunk.
 */
export function ReactionPicker({ open, onPick, onDismiss, className }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent | TouchEvent) => {
      if (!ref.current?.contains(e.target as Node)) onDismiss();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("touchstart", onClick, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("touchstart", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onDismiss]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          role="menu"
          aria-label="Choisir une réaction"
          initial={{ opacity: 0, scale: 0.9, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 4 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          // Position is parent-controlled via `className`. Defaults to "above
          // the trigger, left-aligned" so it stacks naturally over the
          // action row at the bottom of a post card / detail.
          className={`absolute z-30 flex items-center gap-1 rounded-full border border-white/10 bg-surface shadow-xl px-2 py-1.5 ${
            className ?? "bottom-full mb-2 left-0"
          }`}
          style={{ backgroundColor: "#1c3148" }}
        >
          {REACTION_KINDS.map((kind) => {
            const meta = REACTION_META[kind];
            return (
              <button
                key={kind}
                type="button"
                role="menuitem"
                aria-label={meta.label}
                title={meta.label}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onPick(kind);
                }}
                className="inline-flex items-center justify-center w-11 h-11 rounded-full text-2xl transition-transform hover:scale-125 hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span aria-hidden>{meta.emoji}</span>
              </button>
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
