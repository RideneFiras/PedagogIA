"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, SearchX, Users } from "lucide-react";

import { Select } from "@/components/ui/Select";
import { api, ApiError } from "@/lib/api/client";
import { LoadMoreButton } from "@/features/feed/load-more-button";
import type { Page, Profile, ReferenceData } from "@/types/api";

import { ProfileCard } from "./profile-card";

/* ─────────────────────────────────────────────────────────────────────────────
 * <EnseignantsPage> — `/app/enseignants` people-finder.
 *
 * Vertical layout (mirrors the feed for muscle memory):
 *   1. Search bar (debounced 300 ms, syncs `?q=`)
 *   2. Subject chip row + niveau/région Select panel
 *   3. Results list (ProfileCard rows)
 *   4. Load-more
 *
 * Filters and the search term live in the URL so back/forward restores them
 * and links are shareable. Single `fetchSeq` ref guards stale responses.
 * ────────────────────────────────────────────────────────────────────────── */

type SearchFilters = {
  subject: string;
  level: string;
  region: string;
};
const EMPTY: SearchFilters = { subject: "", level: "", region: "" };
const PAGE_SIZE = 20;

type Props = {
  initialPage: Page<Profile>;
  reference: ReferenceData;
  viewerId: string;
};

export function EnseignantsPage({ initialPage, reference, viewerId }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialFilters = useMemo<SearchFilters>(
    () => ({
      subject: searchParams.get("subject") ?? "",
      level: searchParams.get("level") ?? "",
      region: searchParams.get("region") ?? "",
    }),
    // Read-once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const initialQ = useMemo(
    () => searchParams.get("q") ?? "",
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [filters, setFilters] = useState<SearchFilters>(initialFilters);
  const [q, setQ] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [items, setItems] = useState<Profile[]>(initialPage.items);
  const [hasMore, setHasMore] = useState<boolean>(initialPage.has_more);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSeq = useRef(0);
  const isFirstRender = useRef(true);

  // Debounce the typed search.
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(id);
  }, [q]);

  const buildQs = useCallback(
    (f: SearchFilters, query: string, offset: number) => {
      const qs = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      if (f.subject) qs.set("subject", f.subject);
      if (f.level) qs.set("level", f.level);
      if (f.region) qs.set("region", f.region);
      const trimmed = query.trim();
      if (trimmed) qs.set("q", trimmed);
      return qs;
    },
    [],
  );

  const loadFirst = useCallback(
    async (f: SearchFilters, query: string) => {
      const seq = ++fetchSeq.current;
      setLoading(true);
      setError(null);
      const qs = buildQs(f, query, 0);
      try {
        const page = await api<Page<Profile>>(`/profiles?${qs.toString()}`);
        if (seq !== fetchSeq.current) return;
        setItems(page.items);
        setHasMore(page.has_more || page.total > page.items.length);
      } catch (err) {
        if (seq !== fetchSeq.current) return;
        setError(
          err instanceof ApiError ? err.message : "Erreur de chargement.",
        );
      } finally {
        if (seq === fetchSeq.current) setLoading(false);
      }
    },
    [buildQs],
  );

  const loadMore = useCallback(async () => {
    const seq = ++fetchSeq.current;
    setLoadingMore(true);
    setError(null);
    const qs = buildQs(filters, debouncedQ, items.length);
    try {
      const page = await api<Page<Profile>>(`/profiles?${qs.toString()}`);
      if (seq !== fetchSeq.current) return;
      setItems((prev) => {
        const next = [...prev, ...page.items];
        setHasMore(page.has_more || page.total > next.length);
        return next;
      });
    } catch (err) {
      if (seq !== fetchSeq.current) return;
      setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
    } finally {
      if (seq === fetchSeq.current) setLoadingMore(false);
    }
  }, [buildQs, filters, debouncedQ, items.length]);

  // Refetch on filter/query change (skips the initial render — we already
  // have `initialPage` from the server).
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    loadFirst(filters, debouncedQ);
  }, [filters, debouncedQ, loadFirst]);

  // Push URL state.
  const urlSyncFirstRender = useRef(true);
  useEffect(() => {
    if (urlSyncFirstRender.current) {
      urlSyncFirstRender.current = false;
      return;
    }
    const qs = new URLSearchParams();
    if (filters.subject) qs.set("subject", filters.subject);
    if (filters.level) qs.set("level", filters.level);
    if (filters.region) qs.set("region", filters.region);
    const trimmed = debouncedQ.trim();
    if (trimmed) qs.set("q", trimmed);
    const next = qs.toString() ? `${pathname}?${qs.toString()}` : pathname;
    router.replace(next, { scroll: false });
  }, [filters, debouncedQ, pathname, router]);

  // Track follow-toggle results so the visible card stays accurate without
  // re-fetching the whole page.
  const onFollowChange = (next: {
    profileId: string;
    following: boolean;
    followers_count: number;
  }) => {
    setItems((prev) =>
      prev.map((p) =>
        p.id === next.profileId
          ? {
              ...p,
              following: next.following,
              followers_count: next.followers_count,
            }
          : p,
      ),
    );
  };

  const filtersActive =
    Boolean(filters.subject) || Boolean(filters.level) || Boolean(filters.region);
  const queryActive = debouncedQ.trim() !== "";
  const anyActive = filtersActive || queryActive;

  const clearAll = () => {
    setFilters(EMPTY);
    setQ("");
    setDebouncedQ("");
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Page header — sidebar names the page, but a tighter header anchors
         expectations on first visit (the people-finder doesn't have a feed
         composer to do that visual work for it). */}
      <header className="space-y-1.5">
        <h1 className="text-h1 text-white">Trouve des collègues</h1>
        <p className="text-body text-text-muted max-w-xl">
          Cherche par nom ou école, filtre par matière, niveau ou région.
          Suis qui te ressemble pour ton fil.
        </p>
      </header>

      {/* Search bar */}
      <div className="relative">
        <Search
          aria-hidden="true"
          className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
        />
        <input
          type="search"
          inputMode="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nom d'un enseignant ou d'une école…"
          aria-label="Rechercher un enseignant"
          className="input pl-11 h-12"
        />
      </div>

      {/* Subject chip row */}
      <div
        className="overflow-x-auto -mx-1 px-1 [&::-webkit-scrollbar]:hidden"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        role="radiogroup"
        aria-label="Filtrer par matière"
      >
        <div className="flex items-center gap-2 py-1">
          <SubjectChip
            label="Toutes les matières"
            active={filters.subject === ""}
            onClick={() => setFilters({ ...filters, subject: "" })}
          />
          {reference.subjects.map((s) => (
            <SubjectChip
              key={s.id}
              label={s.label}
              active={filters.subject === s.id}
              onClick={() => setFilters({ ...filters, subject: s.id })}
            />
          ))}
        </div>
      </div>

      {/* Niveau + Région selects */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Select
          label="Niveau"
          placeholder="Tous les niveaux"
          value={filters.level || null}
          onChange={(v) => setFilters({ ...filters, level: v ?? "" })}
          options={reference.levels.map((l) => ({
            value: l.id,
            label: l.label,
            description: l.stage,
          }))}
        />
        <Select
          label="Région"
          placeholder="Toutes les régions"
          value={filters.region || null}
          onChange={(v) => setFilters({ ...filters, region: v ?? "" })}
          options={reference.regions.map((r) => ({
            value: r.id,
            label: r.label,
          }))}
        />
      </div>

      {anyActive && (
        <div className="-mt-2">
          <button
            type="button"
            onClick={clearAll}
            className="text-caption text-text-muted hover:text-white underline-offset-4 hover:underline"
          >
            Effacer les filtres
          </button>
        </div>
      )}

      {/* Results */}
      <div className="relative pt-2 min-h-[200px]">
        {loading && items.length > 0 && (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 inline-flex items-center gap-2 text-caption text-text-muted bg-bg/80 backdrop-blur px-3 py-1.5 rounded-full border border-border z-10">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Chargement…
          </div>
        )}
        {error ? (
          <div role="alert" className="form-summary">
            {error}
          </div>
        ) : loading && items.length === 0 ? (
          <SearchSkeleton />
        ) : items.length === 0 ? (
          queryActive ? (
            <EmptyState
              icon={SearchX}
              title={`Aucun résultat pour « ${debouncedQ} ».`}
              body="Essaie un autre mot-clé, ou élargis tes filtres."
              actionLabel="Effacer les filtres"
              onAction={clearAll}
            />
          ) : anyActive ? (
            <EmptyState
              icon={SearchX}
              title="Aucun enseignant ne correspond."
              body="Essaie d'élargir tes critères."
              actionLabel="Effacer les filtres"
              onAction={clearAll}
            />
          ) : (
            <EmptyState
              icon={Users}
              title="La communauté grandit."
              body="Reviens bientôt — les premiers profils arrivent."
            />
          )
        ) : (
          <>
            <ul className="space-y-3">
              {items.map((profile, i) => (
                <motion.div
                  key={profile.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.32,
                    delay: Math.min(i * 0.03, 0.18),
                  }}
                >
                  <ProfileCard
                    profile={profile}
                    reference={reference}
                    viewerId={viewerId}
                    onFollowChange={onFollowChange}
                  />
                </motion.div>
              ))}
            </ul>
            <LoadMoreButton
              loading={loadingMore}
              hasMore={hasMore}
              onClick={loadMore}
            />
          </>
        )}
      </div>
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
      onClick={onClick}
      className={[
        "chip chip-select shrink-0 whitespace-nowrap px-4 py-2.5 text-sm",
        active ? "chip-active" : "",
      ].join(" ")}
    >
      {label}
    </button>
  );
}

function SearchSkeleton() {
  return (
    <ul className="space-y-3" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="card p-4 sm:p-5 animate-pulse">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-full bg-white/10 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/2 rounded bg-white/10" />
              <div className="h-3 w-2/3 rounded bg-white/5" />
              <div className="flex gap-2 pt-2">
                <div className="h-5 w-16 rounded-full bg-white/5" />
                <div className="h-5 w-14 rounded-full bg-white/5" />
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function EmptyState({
  icon: Icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon: typeof SearchX;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="card p-10 md:p-12 text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-white/15 bg-white/5 text-text-muted mb-4">
        <Icon className="w-6 h-6" strokeWidth={1.6} />
      </div>
      <h3 className="text-h2 text-white mb-1.5">{title}</h3>
      <p className="text-body text-text-muted max-w-md mx-auto mb-4">{body}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="btn-outline text-sm">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
