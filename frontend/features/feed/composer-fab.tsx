"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";

/* ─────────────────────────────────────────────────────────────────────────────
 * <ComposerFab> — Phase 1.5.K mobile polish. A tiny "+ Composer" floating
 * button that appears bottom-right when the user has scrolled past the
 * composer card. Tap → scroll back to the composer + focus its textarea.
 *
 * Mobile only (hidden at lg+). Sits ABOVE the bottom tab bar (bottom-24).
 * Hidden while the composer is visible — no point shouting at the user
 * about an entry point that's already in their viewport.
 *
 * Implementation notes:
 *   - We accept the IDs of the composer container + its textarea by string
 *     so this stays a leaf component the feed-page hands a target to,
 *     rather than reaching into the DOM blindly.
 *   - IntersectionObserver with `rootMargin: "-80px 0px 0px 0px"` so the
 *     FAB only shows once the composer has scrolled meaningfully past
 *     the top — a few pixels of overlap shouldn't trigger it.
 *   - The button is 56 × 56 (well above the 44 px tap target) and uses
 *     `aria-label` since the icon is the only content.
 * ────────────────────────────────────────────────────────────────────────── */

type Props = {
  /** DOM id of the composer container to observe + scroll to. */
  composerId: string;
  /** DOM id of the textarea inside the composer to focus on tap. */
  textareaId: string;
};

export function ComposerFab({ composerId, textareaId }: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("IntersectionObserver" in window)) return;
    const target = document.getElementById(composerId);
    if (!target) return;

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // Show the FAB only when the composer is OUT of view.
          setVisible(!entry.isIntersecting);
        }
      },
      { rootMargin: "-80px 0px 0px 0px", threshold: 0 },
    );
    obs.observe(target);
    return () => obs.disconnect();
  }, [composerId]);

  const onClick = () => {
    const target = document.getElementById(composerId);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    // Focus after the scroll has had a moment to start — keyboard pops
    // up immediately and competes with the scroll, so the small delay
    // lets the user see WHERE they're being taken.
    window.setTimeout(() => {
      const ta = document.getElementById(textareaId);
      if (ta instanceof HTMLTextAreaElement) ta.focus();
    }, 350);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Composer une publication"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={[
        // Mobile-only. The bottom tab bar lives at bottom-0 with h-16 = 64 px,
        // so 24 px clears it and feels detached.
        "lg:hidden fixed right-4 bottom-24 z-40",
        "inline-flex items-center justify-center",
        "w-14 h-14 rounded-full",
        "bg-primary text-bg shadow-2xl shadow-primary/30",
        "transition-all duration-200",
        visible
          ? "opacity-100 translate-y-0 pointer-events-auto"
          : "opacity-0 translate-y-2 pointer-events-none",
      ].join(" ")}
    >
      <Plus className="w-6 h-6" strokeWidth={2.2} />
    </button>
  );
}
