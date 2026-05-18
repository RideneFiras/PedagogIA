"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { api } from "@/lib/api/client";
import type { Page, ReactionKind, Reactor } from "@/types/api";

import { REACTION_KINDS, REACTION_META } from "@/features/posts/reactions";

/* ─────────────────────────────────────────────────────────────────────────────
 * <ReactionsModal> — Phase 1.5.D "who reacted" sheet.
 *
 * Opens from the reactions cluster (top-3 emoji + total count) on the post
 * card and post detail. Tabs derive from the `summary` prop: "Tous" is
 * always present, then one tab per kind that has ≥ 1 reactor (in the
 * canonical `REACTION_KINDS` order). Switching tabs resets pagination and
 * refetches.
 *
 * Pagination follows the rest of the app's pattern — a "Voir plus" button
 * at the bottom rather than infinite scroll. Owner rule: the audience is
 * Facebook-trained 40–60 year olds; "load more" reads as a familiar action.
 *
 * Backdrop tap and Esc both close. The modal is anchored centrally and
 * mounts to the page root (no portal — the framer-motion AnimatePresence
 * lives inside the parent), so the parent component must control mount /
 * unmount via the `open` prop.
 * ────────────────────────────────────────────────────────────────────────── */

const PAGE_SIZE = 20;

type TabValue = "all" | ReactionKind;

type Props = {
  postId: string;
  open: boolean;
  onClose: () => void;
  /**
   * `reactions_summary` from the post — used to derive which tabs to show
   * and the count badge per tab. Keys outside `REACTION_KINDS` are ignored.
   */
  summary: Record<string, number>;
  /** Defaults to `"all"`. */
  initialKind?: TabValue;
};

export function ReactionsModal({
  postId,
  open,
  onClose,
  summary,
  initialKind = "all",
}: Props) {
  const [tab, setTab] = useState<TabValue>(initialKind);
  const [items, setItems] = useState<Reactor[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset the tab whenever the parent re-opens the modal with a fresh
  // `initialKind`. The user might click the cluster, then click a tab,
  // then close, then click the cluster again — we want a clean slate.
  useEffect(() => {
    if (open) setTab(initialKind);
  }, [open, initialKind]);

  // Tabs: "Tous" first, then any kind with ≥ 1 reactor in canonical order.
  const tabs = useMemo(() => {
    const total = Object.values(summary ?? {}).reduce((a, b) => a + b, 0);
    const out: { value: TabValue; count: number; label: string; emoji: string }[] = [
      { value: "all", count: total, label: "Tous", emoji: "" },
    ];
    for (const k of REACTION_KINDS) {
      const c = summary?.[k] ?? 0;
      if (c > 0) {
        out.push({
          value: k,
          count: c,
          label: REACTION_META[k].label,
          emoji: REACTION_META[k].emoji,
        });
      }
    }
    return out;
  }, [summary]);

  const fetchPage = useCallback(
    async (kind: TabValue, nextOffset: number, append: boolean) => {
      const qs = new URLSearchParams();
      if (kind !== "all") qs.set("kind", kind);
      qs.set("limit", String(PAGE_SIZE));
      qs.set("offset", String(nextOffset));
      try {
        if (append) {
          setLoadingMore(true);
        } else {
          setLoading(true);
        }
        setError(null);
        const res = await api<Page<Reactor>>(
          `/posts/${postId}/reactions?${qs.toString()}`,
        );
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setOffset(res.offset + res.items.length);
        setHasMore(res.has_more);
      } catch {
        setError("Chargement impossible. Réessaie.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [postId],
  );

  // Reload from scratch whenever the modal opens or the tab changes.
  useEffect(() => {
    if (!open) return;
    setItems([]);
    setOffset(0);
    setHasMore(false);
    setTotal(0);
    fetchPage(tab, 0, false);
  }, [open, tab, fetchPage]);

  // Esc to close. Mount only while the modal is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Body scroll-lock while the sheet is up. Cheap and matches the FB feel.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 bg-bg/70 backdrop-blur-[2px] cursor-default"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Réactions"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="fixed inset-0 z-50 flex items-center justify-center px-4 pointer-events-none"
          >
            <div
              className="card pointer-events-auto w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden p-0"
              style={{ backgroundColor: "#1c3148" }}
            >
              {/* Header */}
              <header className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-white/5">
                <h2 className="text-h3 text-white">Réactions</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full text-text-muted hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </header>

              {/* Tabs */}
              <div
                role="tablist"
                aria-label="Filtrer par réaction"
                className="flex items-center gap-1 px-3 pt-2 pb-1 border-b border-white/5 overflow-x-auto"
              >
                {tabs.map((t) => {
                  const active = t.value === tab;
                  return (
                    <button
                      key={t.value}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setTab(t.value)}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors min-h-[44px] sm:min-h-0 ${
                        active
                          ? "text-white border-primary"
                          : "text-text-muted border-transparent hover:text-white"
                      }`}
                    >
                      {t.emoji && (
                        <span aria-hidden className="text-base leading-none">
                          {t.emoji}
                        </span>
                      )}
                      <span>{t.label}</span>
                      <span
                        className={`text-caption ${
                          active ? "text-primary" : "text-text-muted"
                        }`}
                      >
                        ({t.count})
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-3 py-3">
                {loading ? (
                  <SkeletonRows />
                ) : error ? (
                  <p
                    role="alert"
                    aria-live="polite"
                    className="text-body text-text-muted text-center py-8"
                  >
                    {error}
                  </p>
                ) : items.length === 0 ? (
                  <p className="text-body text-text-muted text-center py-8">
                    Personne pour l'instant.
                  </p>
                ) : (
                  <ul className="flex flex-col">
                    {items.map((r) => (
                      <ReactorRow key={`${r.author.id}-${r.kind}`} reactor={r} onClose={onClose} />
                    ))}
                  </ul>
                )}
              </div>

              {/* Footer */}
              <footer className="flex items-center justify-end gap-2 px-4 py-3 border-t border-white/5">
                {!loading && hasMore && (
                  <button
                    type="button"
                    onClick={() => fetchPage(tab, offset, true)}
                    disabled={loadingMore}
                    className="btn-outline text-sm py-2 px-4 disabled:opacity-60"
                  >
                    {loadingMore ? "Chargement…" : "Voir plus"}
                  </button>
                )}
                {!loading && !hasMore && items.length > 0 && total > 0 && (
                  <span className="text-caption text-text-muted mr-auto">
                    {total === 1
                      ? "1 personne au total"
                      : `${total} personnes au total`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-outline text-sm py-2 px-4"
                >
                  Fermer
                </button>
              </footer>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/* ───────────────────────────── <ReactorRow> ───────────────────────────── */

function ReactorRow({
  reactor,
  onClose,
}: {
  reactor: Reactor;
  onClose: () => void;
}) {
  const meta = REACTION_META[reactor.kind];
  return (
    <li>
      <Link
        href={`/app/profile/${reactor.author.id}`}
        onClick={onClose}
        className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 transition-colors min-h-[56px]"
      >
        <Avatar profile={reactor.author} size={40} textClassName="text-sm" />
        <div className="min-w-0 flex-1">
          <div className="text-body font-semibold text-white truncate">
            {reactor.author.full_name}
          </div>
          {reactor.author.school && (
            <div className="text-caption text-text-muted truncate">
              {reactor.author.school}
            </div>
          )}
        </div>
        <span
          className="chip chip-display shrink-0"
          aria-label={`Réaction : ${meta.label}`}
          title={meta.label}
        >
          <span aria-hidden className="text-base leading-none">
            {meta.emoji}
          </span>
          <span className="hidden sm:inline">{meta.label}</span>
        </span>
      </Link>
    </li>
  );
}

/* ───────────────────────── <SkeletonRows> ─────────────────────────────── */

function SkeletonRows() {
  return (
    <ul className="flex flex-col">
      {Array.from({ length: 5 }).map((_, i) => (
        <li
          key={i}
          className="flex items-center gap-3 px-2 py-2 min-h-[56px]"
          aria-hidden="true"
        >
          <span className="w-10 h-10 rounded-full bg-white/5 animate-pulse" />
          <div className="flex-1 min-w-0 space-y-1.5">
            <span className="block h-3.5 w-32 max-w-full rounded bg-white/5 animate-pulse" />
            <span className="block h-3 w-20 max-w-full rounded bg-white/5 animate-pulse" />
          </div>
          <span className="w-12 h-6 rounded-full bg-white/5 animate-pulse" />
        </li>
      ))}
    </ul>
  );
}
