"use client";

import { useEffect, useState } from "react";
import { Search, X, RotateCw } from "lucide-react";

type Props = {
  value: string;                       // committed value from parent
  onChange: (next: string) => void;    // called after debounce settles
  placeholder?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  trailing?: React.ReactNode;          // e.g. "Effacer les filtres" link
};

/* ─────────────────────────────────────────────────────────────────────────────
 * <SearchBar> — single thin pill input, NOT wrapped in a card.
 *
 * Visual contract: distinct from the composer card. The composer is an elevated
 * surface (`.card`); search is a flat pill that lives in the page chrome. This
 * separation prevents the "two stacked input cards" confusion flagged in
 * FINDINGS §4.
 *
 * The 300 ms debounce in this component drives filter-on-type behaviour for the
 * whole feed — committed value flows up to FeedPage which refetches.
 * ────────────────────────────────────────────────────────────────────────── */
export function SearchBar({
  value,
  onChange,
  placeholder = "Chercher une fiche, un mot-clé…",
  onRefresh,
  refreshing,
  trailing,
}: Props) {
  const [local, setLocal] = useState(value);

  // Reset local when parent committed value changes externally (e.g. clear-all)
  useEffect(() => setLocal(value), [value]);

  // Debounced commit (300 ms)
  useEffect(() => {
    if (local === value) return;
    const t = setTimeout(() => onChange(local), 300);
    return () => clearTimeout(t);
  }, [local, value, onChange]);

  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1 min-w-0">
        <Search
          className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setLocal("");
          }}
          placeholder={placeholder}
          aria-label="Recherche"
          className="input pl-10 pr-9 h-11 min-h-[44px] rounded-full"
        />
        {local && (
          <button
            type="button"
            onClick={() => setLocal("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-full text-text-muted hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Effacer la recherche"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="Rafraîchir le fil"
          title="Rafraîchir"
          className="shrink-0 inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-white/15 bg-white/[0.03] text-text hover:text-white hover:border-white/35 transition-colors disabled:opacity-50"
        >
          <RotateCw
            className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
            strokeWidth={1.8}
          />
        </button>
      )}

      {trailing}
    </div>
  );
}
