"use client";

import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Loader2,
  SearchX,
  Sparkles,
  Heart,
  MessageSquare,
  Users,
} from "lucide-react";

import { api, ApiError } from "@/lib/api/client";
import type { Page, Post, ReferenceData } from "@/types/api";

import { ComposeForm } from "@/features/posts/compose-form";
import { PostCard } from "@/features/posts/post-card";
import {
  EMPTY_FILTERS,
  FilterBar,
  type FeedFilters,
} from "@/features/feed/filter-bar";
import { SearchBar } from "@/features/feed/search-bar";
import { LoadMoreButton } from "@/features/feed/load-more-button";
import { ActiveFilters } from "@/features/feed/active-filters";
import { InviteColleagueButton } from "@/components/ui/InviteColleagueModal";
import { FeedSkeleton } from "@/features/feed/feed-skeleton";
import { WelcomeCard } from "@/features/feed/welcome-card";
import { ComposerFab } from "@/features/feed/composer-fab";

type Props = {
  initialFeed: Page<Post>;
  reference: ReferenceData;
  viewerFirstName: string;
  viewerFullName: string;
  viewerAvatarUrl: string | null;
  viewerId: string;
};

const PAGE_SIZE = 20;

// Phase 1.5.E — feed scope. `all` (default) is the public chronological feed;
// `contacts` restricts to authors the viewer follows. The scope lives in the
// URL alongside the other filters so links are shareable.
type FeedScope = "all" | "contacts";

/* ─────────────────────────────────────────────────────────────────────────────
 * <FeedPage> — `/app` entry.
 *
 * Vertical stack (top → bottom), inside the shell's max-w-720 center column:
 *   1. ComposeForm        — top-of-feed entry (sibling agent owns)
 *   2. SearchBar          — thin pill, debounced 300 ms
 *   3. FilterBar          — subject chip row + collapsible niveau/région
 *   4. Posts list / skeleton / empty state
 *   5. LoadMoreButton
 *
 * No greeting, no page title — the sidebar already names the page (FINDINGS §4
 * "double titles" finding). Composer + search + chip row fit above the fold on
 * 390 px (~80 + 48 + 56 ≈ 184 px above the first post card).
 *
 * Filters apply on change (filter-as-you-click, matches Facebook). Search
 * commits after 300 ms debounce. A single `fetchSeq` guard drops stale
 * responses when the user rapidly changes filters mid-fetch.
 * ────────────────────────────────────────────────────────────────────────── */
export function FeedPage({
  initialFeed,
  reference,
  viewerFirstName,
  viewerFullName,
  viewerAvatarUrl,
  viewerId,
}: Props) {
  // viewerFirstName is no longer rendered as an inline greeting (FINDINGS §4
  // dropped the in-feed greeting); it now feeds the first-run <WelcomeCard>.

  // URL state — `?subject=&level=&region=&q=` is the source of truth so browser
  // back/forward restores filters and links are shareable. We seed component
  // state from the URL on first mount, then push back to it on every change via
  // `router.replace` (no history entry per keystroke).
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialFilters = useMemo<FeedFilters>(
    () => ({
      subject: searchParams.get("subject") ?? "",
      level: searchParams.get("level") ?? "",
      region: searchParams.get("region") ?? "",
    }),
    // Read-once on mount — subsequent URL updates come FROM us, not the other way.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const initialQ = useMemo(
    () => searchParams.get("q") ?? "",
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const initialScope = useMemo<FeedScope>(
    () => (searchParams.get("scope") === "contacts" ? "contacts" : "all"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [posts, setPosts] = useState<Post[]>(initialFeed.items);
  const [filters, setFilters] = useState<FeedFilters>(initialFilters);
  const [q, setQ] = useState(initialQ);
  const [scope, setScope] = useState<FeedScope>(initialScope);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(initialFeed.has_more);

  const subjectMap = useMemo(
    () => new Map(reference.subjects.map((s) => [s.id, s.label])),
    [reference.subjects],
  );
  const levelMap = useMemo(
    () => new Map(reference.levels.map((l) => [l.id, l.label])),
    [reference.levels],
  );

  const filtersActive =
    Boolean(filters.subject) || Boolean(filters.level) || Boolean(filters.region);
  const queryActive = q.trim() !== "";
  const anyActive = filtersActive || queryActive;

  // Refetch when filters or q change. Skips the very first render (we already have initialFeed).
  const isFirstRender = useRef(true);
  const fetchSeq = useRef(0);

  const buildQs = useCallback(
    (f: FeedFilters, query: string, s: FeedScope, offset: number) => {
      const qs = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      if (f.subject) qs.set("subject", f.subject);
      if (f.level) qs.set("level", f.level);
      if (f.region) qs.set("region", f.region);
      const trimmed = query.trim();
      if (trimmed) qs.set("q", trimmed);
      if (s === "contacts") qs.set("scope", "contacts");
      return qs;
    },
    [],
  );

  const loadFirstPage = useCallback(
    async (f: FeedFilters, query: string, s: FeedScope) => {
      const seq = ++fetchSeq.current;
      setLoading(true);
      setError(null);
      const qs = buildQs(f, query, s, 0);
      try {
        const page = await api<Page<Post>>(`/posts?${qs.toString()}`);
        if (seq !== fetchSeq.current) return;
        setPosts(page.items);
        setHasMore(page.has_more || page.total > page.items.length);
      } catch (err) {
        if (seq !== fetchSeq.current) return;
        setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
      } finally {
        if (seq === fetchSeq.current) setLoading(false);
      }
    },
    [buildQs],
  );

  const loadNextPage = useCallback(async () => {
    const seq = ++fetchSeq.current;
    setLoadingMore(true);
    setError(null);
    const offset = posts.length;
    const qs = buildQs(filters, q, scope, offset);
    try {
      const page = await api<Page<Post>>(`/posts?${qs.toString()}`);
      if (seq !== fetchSeq.current) return;
      setPosts((prev) => {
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
  }, [buildQs, filters, q, scope, posts.length]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    loadFirstPage(filters, q, scope);
  }, [filters, q, scope, loadFirstPage]);

  // Push current filters + query + scope to the URL (replace, not push, so each
  // keystroke doesn't bloat history). Skip the first render — initial values
  // already came from the URL.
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
    const trimmed = q.trim();
    if (trimmed) qs.set("q", trimmed);
    if (scope === "contacts") qs.set("scope", "contacts");
    const next = qs.toString() ? `${pathname}?${qs.toString()}` : pathname;
    router.replace(next, { scroll: false });
  }, [filters, q, scope, pathname, router]);

  // Restore state from URL on browser back/forward. `useSearchParams` re-runs
  // on navigation; reconcile only if the URL drifted from local state (avoids
  // a feedback loop with the sync effect above).
  useEffect(() => {
    const urlSubject = searchParams.get("subject") ?? "";
    const urlLevel = searchParams.get("level") ?? "";
    const urlRegion = searchParams.get("region") ?? "";
    const urlQ = searchParams.get("q") ?? "";
    const urlScope: FeedScope =
      searchParams.get("scope") === "contacts" ? "contacts" : "all";

    const drift =
      urlSubject !== filters.subject ||
      urlLevel !== filters.level ||
      urlRegion !== filters.region ||
      urlQ !== q ||
      urlScope !== scope;
    if (!drift) return;
    setFilters({ subject: urlSubject, level: urlLevel, region: urlRegion });
    setQ(urlQ);
    setScope(urlScope);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const onPostCreated = (post: Post) => {
    // Only show the new post at the top if it matches the current filters.
    const matches =
      (!filters.subject || post.subject === filters.subject) &&
      (!filters.level || post.level === filters.level);
    // Region filter applies to author, not the post — skip strict check here.
    if (matches) {
      setPosts((prev) => [post, ...prev]);
    } else {
      // Don't surface, but the post exists outside the current filter scope.
      // (Quiet skip; user can clear filters to see it.)
    }
  };

  const onPostUpdated = (updated: Post) => {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const clearAll = () => {
    setFilters(EMPTY_FILTERS);
    setQ("");
  };

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await loadFirstPage(filters, q, scope);
    setRefreshing(false);
  }, [loadFirstPage, filters, q, scope]);

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* 0. First-run welcome card — dismissable, localStorage-gated, feed only. */}
      <WelcomeCard
        firstName={viewerFirstName}
        fullName={viewerFullName}
        viewerId={viewerId}
        avatarUrl={viewerAvatarUrl}
      />

      {/* 1. Composer — top-of-feed entry. Sibling posts agent owns the visual. */}
      <ComposeForm reference={reference} onPostCreated={onPostCreated} />

      {/* 1b. Phase 1.5.E — feed scope. Two-pill segmented control. Sits ABOVE
         the search + chip rows because it changes the *universe* of posts
         being filtered, not the filters themselves. URL is the source of
         truth — selecting "Mes contacts" appends `?scope=contacts`. */}
      <ScopeToggle scope={scope} onChange={setScope} />

      {/* 2. Search + optional Rafraîchir + Effacer-les-filtres link */}
      <SearchBar
        value={q}
        onChange={setQ}
        onRefresh={refresh}
        refreshing={refreshing}
        trailing={
          anyActive ? (
            <button
              type="button"
              onClick={clearAll}
              className="shrink-0 text-caption text-text-muted hover:text-white transition-colors underline-offset-4 hover:underline px-2"
            >
              Effacer les filtres
            </button>
          ) : null
        }
      />

      {/* 3. Filter chip row + Plus-de-filtres */}
      <FilterBar reference={reference} value={filters} onChange={setFilters} />

      {/* 3b. Active-filters pill strip — single source of truth for "what's
         currently filtering my fil". Each pill has a × to remove that filter
         individually; the trailing link wipes everything. Renders null when
         nothing is active. */}
      <ActiveFilters
        reference={reference}
        filters={filters}
        q={q}
        onRemoveSubject={() => setFilters({ ...filters, subject: "" })}
        onRemoveLevel={() => setFilters({ ...filters, level: "" })}
        onRemoveRegion={() => setFilters({ ...filters, region: "" })}
        onRemoveQuery={() => setQ("")}
        onClearAll={clearAll}
      />

      {/* 4. Feed list — skeleton during initial load, empty state otherwise. */}
      <div className="relative pt-2 min-h-[200px]">
        {loading && posts.length > 0 && (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 inline-flex items-center gap-2 text-caption text-text-muted bg-bg/80 backdrop-blur px-3 py-1.5 rounded-full border border-border z-10">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Chargement…
          </div>
        )}

        {error ? (
          <div role="alert" className="form-summary">
            {error}
          </div>
        ) : loading && posts.length === 0 ? (
          <FeedSkeleton />
        ) : posts.length === 0 ? (
          queryActive ? (
            <NoSearchMatch q={q} onClear={clearAll} />
          ) : anyActive ? (
            <NoMatch onClear={clearAll} />
          ) : scope === "contacts" ? (
            <EmptyContacts onSwitchToAll={() => setScope("all")} />
          ) : (
            <EmptyFeed viewerId={viewerId} />
          )
        ) : (
          <>
            <ul className="space-y-4">
              <AnimatePresence initial={false} mode="popLayout">
                {posts.map((post, i) => (
                  <motion.li
                    key={post.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{
                      duration: 0.35,
                      delay: Math.min(i * 0.03, 0.2),
                    }}
                  >
                    <PostCard
                      post={post}
                      subjectMap={subjectMap}
                      levelMap={levelMap}
                      onUpdate={onPostUpdated}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <LoadMoreButton
              loading={loadingMore}
              hasMore={hasMore}
              onClick={loadNextPage}
            />
          </>
        )}
      </div>

      {/* Phase 1.5.K — sticky composer entry FAB. Mobile only, appears only
         once the user has scrolled past the composer card. Tap → smooth-scroll
         back to it + focus the body textarea. Hidden on desktop. */}
      <ComposerFab composerId="compose-form" textareaId="compose-body" />
    </div>
  );
}


/* ─────────────────────────────────────────────────────────────────────────────
 * EmptyFeed — sample-card pattern (FINDINGS §4): a soft "this is what a post
 * looks like" preview that doubles as a tutorial cue, plus a small reassurance
 * line. Not a real card — content is muted, no actions are clickable.
 * ────────────────────────────────────────────────────────────────────────── */
function EmptyFeed({ viewerId }: { viewerId: string }) {
  return (
    <div className="space-y-4">
      <div className="text-center px-4 pt-2">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl border border-primary/30 bg-primary/10 text-primary mb-3">
          <Sparkles className="w-6 h-6" strokeWidth={1.6} />
        </div>
        <h3 className="text-h2 text-white mb-1.5">
          Le fil est encore vide.
        </h3>
        <p className="text-body text-text-muted max-w-md mx-auto mb-4">
          Publie la première fiche, ou invite un collègue à te rejoindre — voici
          à quoi ressemblera ton fil.
        </p>
        <InviteColleagueButton viewerId={viewerId} variant="outline" />
      </div>

      {/* Sample card — grayed out, "exemple" badge, not interactive */}
      <div
        className="card p-5 relative opacity-70 select-none"
        aria-hidden="true"
      >
        <span className="absolute top-3 right-3 text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-white/10 text-text-muted">
          exemple
        </span>
        <div className="flex items-center gap-3 mb-4">
          <div className="avatar w-10 h-10 text-sm">KB</div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              Khadija Ben Salah
            </div>
            <div className="text-caption text-text-muted truncate">
              École primaire El Manar 1 · il y a 2 h
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          <span className="chip chip-display text-[11px]">Mathématiques</span>
          <span className="chip chip-display text-[11px]">CE2</span>
        </div>
        <h4 className="text-h3 text-white mb-1.5">
          Comment introduire la table de 7 en CE2
        </h4>
        <p className="text-body text-text-muted">
          J&apos;ai testé une approche par groupes de 7 objets (cailloux, perles) avant
          la mémorisation. En 20 min, la classe a saisi la logique de la table…
        </p>
        <div className="flex items-center gap-6 mt-4 pt-3 border-t border-white/5 text-text-muted text-caption">
          <span className="inline-flex items-center gap-1.5">
            <Heart className="w-4 h-4" /> 12
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4" /> 4
          </span>
        </div>
      </div>
    </div>
  );
}

function NoMatch({ onClear }: { onClear: () => void }) {
  return (
    <div className="card p-10 md:p-12 text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-white/15 bg-white/5 text-text-muted mb-4">
        <SearchX className="w-6 h-6" strokeWidth={1.6} />
      </div>
      <h3 className="text-h2 text-white mb-1.5">
        Aucune ressource ne correspond.
      </h3>
      <p className="text-body text-text-muted max-w-md mx-auto mb-4">
        Essaie d&apos;élargir tes critères ou efface les filtres.
      </p>
      <button type="button" onClick={onClear} className="btn-outline text-sm">
        Effacer les filtres
      </button>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <ScopeToggle> — Phase 1.5.E "Tout le fil" / "Mes contacts" two-pill switch.
 *
 * Visually a segmented control: one rounded container, two pill buttons,
 * the active one filled with primary tint. Sits above the search row so it
 * reads as a higher-level filter than the chip row below.
 * ────────────────────────────────────────────────────────────────────────── */
function ScopeToggle({
  scope,
  onChange,
}: {
  scope: FeedScope;
  onChange: (next: FeedScope) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Portée du fil"
      className="inline-flex p-1 rounded-full bg-white/[0.04] border border-white/10 gap-1"
    >
      <ScopePill
        active={scope === "all"}
        onClick={() => onChange("all")}
        label="Tout le fil"
      />
      <ScopePill
        active={scope === "contacts"}
        onClick={() => onChange("contacts")}
        label="Mes contacts"
        Icon={Users}
      />
    </div>
  );
}

function ScopePill({
  active,
  onClick,
  label,
  Icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  Icon?: typeof Users;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={[
        "inline-flex items-center gap-1.5 px-4 h-9 rounded-full text-sm font-medium transition-all",
        active
          ? "bg-primary/20 text-primary border border-primary/40"
          : "text-text-muted hover:text-white border border-transparent",
      ].join(" ")}
    >
      {Icon && <Icon className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />}
      {label}
    </button>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <EmptyContacts> — shown when scope=contacts returns zero posts (the viewer
 * follows nobody, or those they follow haven't posted). The two-button path
 * (browse people OR switch back to the full feed) keeps the cul-de-sac short.
 * ────────────────────────────────────────────────────────────────────────── */
function EmptyContacts({ onSwitchToAll }: { onSwitchToAll: () => void }) {
  return (
    <div className="card p-10 md:p-12 text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl border border-primary/30 bg-primary/10 text-primary mb-3">
        <Users className="w-6 h-6" strokeWidth={1.6} />
      </div>
      <h3 className="text-h2 text-white mb-1.5">
        Tu ne suis encore personne.
      </h3>
      <p className="text-body text-text-muted max-w-md mx-auto mb-4">
        Découvre les enseignants pour commencer à construire ton fil.
      </p>
      <div className="flex flex-col sm:flex-row gap-2 justify-center">
        <Link href="/app/enseignants" className="btn-primary text-sm">
          Découvrir les enseignants
        </Link>
        <button
          type="button"
          onClick={onSwitchToAll}
          className="btn-outline text-sm"
        >
          Voir tout le fil
        </button>
      </div>
    </div>
  );
}

function NoSearchMatch({ q, onClear }: { q: string; onClear: () => void }) {
  return (
    <div className="card p-10 md:p-12 text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-white/15 bg-white/5 text-text-muted mb-4">
        <SearchX className="w-6 h-6" strokeWidth={1.6} />
      </div>
      <h3 className="text-h2 text-white mb-1.5">
        Aucun résultat pour «&nbsp;{q}&nbsp;»
      </h3>
      <p className="text-body text-text-muted max-w-md mx-auto mb-4">
        Essaie un autre mot-clé, ou efface ta recherche pour repartir du fil complet.
      </p>
      <button type="button" onClick={onClear} className="btn-outline text-sm">
        Effacer la recherche
      </button>
    </div>
  );
}
