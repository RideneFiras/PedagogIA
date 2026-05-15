"use client";

import { X } from "lucide-react";
import type { ReferenceData } from "@/types/api";
import type { FeedFilters } from "./filter-bar";

type Props = {
  reference: ReferenceData;
  filters: FeedFilters;
  q: string;
  onRemoveSubject: () => void;
  onRemoveLevel: () => void;
  onRemoveRegion: () => void;
  onRemoveQuery: () => void;
  onClearAll: () => void;
};

/* ─────────────────────────────────────────────────────────────────────────────
 * <ActiveFilters> — horizontal row of `.chip-filter` pills showing every active
 * filter (subject / level / region / search). Each chip has an × remove icon,
 * and a trailing "Effacer les filtres" link clears all four at once.
 *
 * Renders `null` when no filters are active so it doesn't take vertical space
 * in the empty state. Wraps naturally on mobile.
 *
 * The chip variants come from `globals.css`: `.chip .chip-filter` for the pill,
 * `.chip-remove` for the × icon hover target.
 * ────────────────────────────────────────────────────────────────────────── */
export function ActiveFilters({
  reference,
  filters,
  q,
  onRemoveSubject,
  onRemoveLevel,
  onRemoveRegion,
  onRemoveQuery,
  onClearAll,
}: Props) {
  const trimmed = q.trim();
  const subjectLabel = filters.subject
    ? reference.subjects.find((s) => s.id === filters.subject)?.label ?? filters.subject
    : null;
  const levelLabel = filters.level
    ? reference.levels.find((l) => l.id === filters.level)?.label ?? filters.level
    : null;
  const regionLabel = filters.region
    ? reference.regions.find((r) => r.id === filters.region)?.label ?? filters.region
    : null;

  const anyActive =
    Boolean(subjectLabel) ||
    Boolean(levelLabel) ||
    Boolean(regionLabel) ||
    Boolean(trimmed);

  if (!anyActive) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      aria-label="Filtres actifs"
      className="flex flex-wrap items-center gap-2"
    >
      {subjectLabel && (
        <FilterPill
          prefix="Matière"
          label={subjectLabel}
          onRemove={onRemoveSubject}
        />
      )}
      {levelLabel && (
        <FilterPill
          prefix="Niveau"
          label={levelLabel}
          onRemove={onRemoveLevel}
        />
      )}
      {regionLabel && (
        <FilterPill
          prefix="Région"
          label={regionLabel}
          onRemove={onRemoveRegion}
        />
      )}
      {trimmed && (
        <FilterPill
          prefix="Recherche"
          label={`« ${trimmed} »`}
          onRemove={onRemoveQuery}
        />
      )}
      <button
        type="button"
        onClick={onClearAll}
        className="ml-1 text-caption text-text-muted hover:text-white transition-colors underline-offset-4 hover:underline"
      >
        Effacer les filtres
      </button>
    </div>
  );
}

function FilterPill({
  prefix,
  label,
  onRemove,
}: {
  prefix: string;
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="chip chip-filter">
      <span className="text-text-muted">{prefix} :</span>
      <span className="text-white">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Retirer le filtre ${prefix.toLowerCase()} ${label}`}
        className="chip-remove"
      >
        <X className="w-3 h-3" aria-hidden="true" />
      </button>
    </span>
  );
}
