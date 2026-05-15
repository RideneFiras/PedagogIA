"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SlidersHorizontal, ChevronDown } from "lucide-react";

import { Select } from "@/components/ui/Select";
import type { ReferenceData } from "@/types/api";

export type FeedFilters = {
  subject: string;
  level: string;
  region: string;
};

export const EMPTY_FILTERS: FeedFilters = { subject: "", level: "", region: "" };

type Props = {
  reference: ReferenceData;
  value: FeedFilters;
  onChange: (next: FeedFilters) => void;
};

/* ─────────────────────────────────────────────────────────────────────────────
 * <FilterBar> — Facebook-idiom filtering for the feed.
 *
 * Layout:
 *   ┌──────────────────────────────────────────────────────────────────────┐
 *   │ [Toutes][Maths][Français][Arabe]…  ──────────── [☰ Plus de filtres] │
 *   └──────────────────────────────────────────────────────────────────────┘
 *
 * Subject is a horizontal scrollable chip row (`.chip-select` + `.chip-active`),
 * single-select to match `?subject=` being scalar. First chip is the "all" reset.
 * Niveau + Région live behind "Plus de filtres" to keep the chrome compact —
 * those have many options (15+ regions) so they belong in a dropdown anyway.
 * Tap targets are ≥44 px (chips: padding makes them 36 px tall by default; we
 * bump padding here so the row meets the 44 px mobile target).
 * ────────────────────────────────────────────────────────────────────────── */
export function FilterBar({ reference, value, onChange }: Props) {
  const [moreOpen, setMoreOpen] = useState(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  // Auto-open the "Plus de filtres" panel if the user already has level/region
  // active (e.g. they came back from a URL with those filters set) so the active
  // state is visible, not hidden behind a closed accordion.
  useEffect(() => {
    if (value.level || value.region) setMoreOpen(true);
  }, [value.level, value.region]);

  const set = <K extends keyof FeedFilters>(key: K, v: FeedFilters[K]) =>
    onChange({ ...value, [key]: v });

  const moreActiveCount = (value.level ? 1 : 0) + (value.region ? 1 : 0);

  // Keep the active subject chip in view as the row mounts / filter changes.
  useEffect(() => {
    if (!scrollerRef.current) return;
    const el = scrollerRef.current.querySelector<HTMLButtonElement>(
      '[data-active="true"]',
    );
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }
  }, [value.subject]);

  return (
    <div>
      {/* Chip row + "Plus de filtres" button.
         The chip row scrolls horizontally on mobile (and overflowing desktop).
         A right-edge fade mask hints "there's more, swipe →" — implemented via
         a CSS mask-image on the scroller's wrapper, not an extra DOM element. */}
      <div className="flex items-center gap-2">
        <div
          className="relative flex-1 min-w-0"
          style={{
            WebkitMaskImage:
              "linear-gradient(to right, black calc(100% - 28px), transparent 100%)",
            maskImage:
              "linear-gradient(to right, black calc(100% - 28px), transparent 100%)",
          }}
        >
          <div
            ref={scrollerRef}
            className="overflow-x-auto -mx-1 px-1 [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            aria-label="Filtrer par matière"
            role="radiogroup"
          >
            <div className="flex items-center gap-2 py-1">
              <SubjectChip
                label="Toutes les matières"
                active={value.subject === ""}
                onClick={() => set("subject", "")}
              />
              {reference.subjects.map((s) => (
                <SubjectChip
                  key={s.id}
                  label={s.label}
                  active={value.subject === s.id}
                  onClick={() => set("subject", s.id)}
                />
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-controls="feed-more-filters"
          className={[
            "shrink-0 inline-flex items-center gap-2 px-3.5 h-11 rounded-full",
            "text-sm font-medium transition-all border min-h-[44px]",
            moreActiveCount > 0
              ? "bg-primary/12 border-primary/50 text-primary"
              : "bg-white/[0.03] border-white/15 text-text hover:text-white hover:border-white/35",
          ].join(" ")}
        >
          <SlidersHorizontal className="w-4 h-4" strokeWidth={1.8} />
          <span className="hidden sm:inline">Plus de filtres</span>
          {moreActiveCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full bg-primary text-bg text-[11px] font-semibold">
              {moreActiveCount}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${moreOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {moreOpen && (
          <motion.div
            id="feed-more-filters"
            key="more"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Niveau"
                placeholder="Tous les niveaux"
                value={value.level || null}
                onChange={(v) => set("level", v ?? "")}
                options={reference.levels.map((l) => ({
                  value: l.id,
                  label: l.label,
                  description: l.stage,
                }))}
              />
              <Select
                label="Région"
                placeholder="Toutes les régions"
                value={value.region || null}
                onChange={(v) => set("region", v ?? "")}
                options={reference.regions.map((r) => ({
                  value: r.id,
                  label: r.label,
                }))}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SubjectChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      data-active={active || undefined}
      onClick={onClick}
      className={[
        "chip chip-select shrink-0 whitespace-nowrap",
        // Bump padding so the chip clears the 44 px mobile tap-target rule.
        "px-4 py-2.5 text-sm",
        active ? "chip-active" : "",
      ].join(" ")}
    >
      {label}
    </button>
  );
}
