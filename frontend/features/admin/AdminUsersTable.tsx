"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search, ShieldCheck, Sparkles } from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { ApiError, listAdminUsers } from "@/lib/api/client";
import type { AdminUser, Page } from "@/types/api";

const PAGE_SIZE = 20;
const DEBOUNCE_MS = 300;

/**
 * Admin users list — Phase 2.C.
 *
 * Client component because it owns:
 *   - debounced search input (?q= sync'd to URL)
 *   - "Voir plus" pagination
 *   - loading + error + empty states
 *
 * Server-fetch via apiServer would be cleaner for SEO but admin is gated
 * anyway, so client-side is fine and lets us avoid layout flash on filter.
 */
export function AdminUsersTable({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const params = useSearchParams();

  const [query, setQuery] = useState(initialQuery);
  const [items, setItems] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounce timer for the URL/query sync.
  const debounceRef = useRef<number | null>(null);

  // Apply the URL ?q= on initial mount so a deep-linked /app/admin?q=fatma
  // pre-fills the input.
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const fetchPage = useCallback(
    async (nextQuery: string, nextOffset: number, append: boolean) => {
      try {
        if (append) {
          setLoadingMore(true);
        } else {
          setLoading(true);
        }
        setError(null);
        const page: Page<AdminUser> = await listAdminUsers({
          q: nextQuery || undefined,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        setTotal(page.total);
        setOffset(nextOffset + page.items.length);
        setItems((prev) => (append ? [...prev, ...page.items] : page.items));
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Impossible de charger les enseignants.";
        setError(msg);
        if (!append) setItems([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  // Initial + on-query-change fetch with debounce.
  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      // Sync to URL so refresh / share preserves filter.
      const next = new URLSearchParams(params.toString());
      if (query) next.set("q", query);
      else next.delete("q");
      const qs = next.toString();
      router.replace(qs ? `/app/admin?${qs}` : "/app/admin");
      fetchPage(query, 0, false);
    }, DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
    // params is unstable across renders; we intentionally only react to query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const hasMore = items.length < total;

  return (
    <div className="space-y-6">
      {/* Search input */}
      <div className="relative">
        <Search
          className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-muted"
          strokeWidth={1.8}
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher par nom ou établissement"
          className="input pl-12 w-full"
          aria-label="Rechercher un enseignant"
        />
      </div>

      {/* Error banner */}
      {error ? (
        <div
          role="alert"
          className="card border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-200"
        >
          {error}
        </div>
      ) : null}

      {/* Loading skeleton */}
      {loading ? <UsersTableSkeleton /> : null}

      {/* Empty state */}
      {!loading && !error && items.length === 0 ? (
        <div className="card text-center px-6 py-12">
          <h2 className="text-h3 mb-2">Aucun enseignant trouvé</h2>
          <p className="text-body text-text-muted">
            {query
              ? `Aucun résultat pour « ${query} ». Essaie un autre terme.`
              : "La plateforme est vide pour l’instant."}
          </p>
        </div>
      ) : null}

      {/* Results table */}
      {!loading && items.length > 0 ? (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-left">
            <thead className="border-b border-border bg-bg/40">
              <tr className="text-caption text-text-muted">
                <th className="px-5 py-3 font-medium">Enseignant</th>
                <th className="px-5 py-3 font-medium">Crédits IA</th>
                <th className="px-5 py-3 font-medium">Publications</th>
                <th className="px-5 py-3 font-medium">Dernière activité</th>
                <th className="px-5 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u, idx) => (
                <tr
                  key={u.id}
                  className={
                    idx % 2 === 0
                      ? "bg-transparent hover:bg-white/[0.02]"
                      : "bg-white/[0.015] hover:bg-white/[0.03]"
                  }
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        profile={{
                          id: u.id,
                          full_name: u.full_name,
                          avatar_url: u.avatar_url,
                        }}
                        size={40}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-white font-medium truncate">
                            {u.full_name}
                          </span>
                          {u.is_admin ? (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide text-primary"
                              title="Administrateur"
                            >
                              <ShieldCheck
                                className="w-3 h-3"
                                strokeWidth={2}
                                aria-hidden
                              />
                              admin
                            </span>
                          ) : null}
                        </div>
                        <div className="text-caption text-text-muted truncate">
                          {u.school ?? "—"}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1.5 text-sm text-white">
                      <Sparkles
                        className="w-4 h-4 text-primary"
                        strokeWidth={1.8}
                        aria-hidden
                      />
                      {u.ai_credits_remaining}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-text">
                    {u.post_count}
                  </td>
                  <td className="px-5 py-4 text-sm text-text-muted">
                    {formatRelative(u.last_active)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`/app/admin/users/${u.id}`}
                      className="btn-outline inline-flex h-9 items-center px-3 text-sm"
                    >
                      Détails
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* Pagination */}
      {!loading && hasMore ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => fetchPage(query, offset, true)}
            disabled={loadingMore}
            className="btn-outline px-5 h-10 text-sm disabled:opacity-60"
          >
            {loadingMore ? "Chargement…" : "Voir plus"}
          </button>
        </div>
      ) : null}

      {/* Total caption */}
      {!loading && items.length > 0 ? (
        <p className="text-caption text-text-muted text-center">
          {items.length} sur {total} enseignant{total > 1 ? "s" : ""}
        </p>
      ) : null}
    </div>
  );
}

function UsersTableSkeleton() {
  return (
    <div className="card overflow-hidden p-0">
      <div className="border-b border-border bg-bg/40 px-5 py-3">
        <div className="h-3 w-32 rounded bg-white/10 animate-pulse" />
      </div>
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 px-5 py-4 border-b border-border last:border-b-0"
        >
          <div className="w-10 h-10 rounded-full bg-white/10 animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-48 rounded bg-white/10 animate-pulse" />
            <div className="h-3 w-32 rounded bg-white/5 animate-pulse" />
          </div>
          <div className="w-20 h-7 rounded bg-white/5 animate-pulse" />
        </div>
      ))}
    </div>
  );
}

/**
 * Compact relative time formatter for the "Dernière activité" column.
 * Keeps it French and short (≤ ~10 chars) so the column doesn't blow up.
 */
function formatRelative(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const diffMs = Date.now() - date.getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return "à l’instant";
  const min = Math.floor(sec / 60);
  if (min < 60) return `il y a ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `il y a ${hr} h`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `il y a ${days} j`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `il y a ${weeks} sem.`;
  const months = Math.floor(days / 30);
  if (months < 12) return `il y a ${months} mois`;
  const years = Math.floor(days / 365);
  return `il y a ${years} an${years > 1 ? "s" : ""}`;
}
