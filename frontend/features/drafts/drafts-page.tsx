"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  BookmarkPlus,
  BookOpen,
  GraduationCap,
  Pencil,
  Send,
  Trash2,
} from "lucide-react";

import { api, ApiError } from "@/lib/api/client";
import type { Page, Post, ReferenceData } from "@/types/api";

type Props = {
  initialDrafts: Page<Post>;
  reference: ReferenceData;
};

/**
 * `/app/drafts` — author's private drafts list.
 *
 * Drafts are surfaced as small "summary cards", not full `<PostCard>`s, because
 * they have no likes / comments / share to act on. The action row carries the
 * three operations a draft supports: Publier (primary), Modifier (outline),
 * Supprimer (outline destructive).
 */
export function DraftsPage({ initialDrafts, reference }: Props) {
  const [drafts, setDrafts] = useState<Post[]>(initialDrafts.items);

  const subjectMap = useMemo(
    () => new Map(reference.subjects.map((s) => [s.id, s.label])),
    [reference.subjects],
  );
  const levelMap = useMemo(
    () => new Map(reference.levels.map((l) => [l.id, l.label])),
    [reference.levels],
  );

  const removeDraft = (id: string) =>
    setDrafts((prev) => prev.filter((d) => d.id !== id));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-h1 text-white mb-2">Mes brouillons</h1>
        <p className="text-body text-text-muted">
          Tes idées en attente de publication. Personne ne les voit à part toi.
        </p>
      </header>

      {drafts.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-4">
          {drafts.map((d) => (
            <li key={d.id}>
              <DraftCard
                draft={d}
                subjectMap={subjectMap}
                levelMap={levelMap}
                onRemoved={removeDraft}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */

function DraftCard({
  draft,
  subjectMap,
  levelMap,
  onRemoved,
}: {
  draft: Post;
  subjectMap: Map<string, string>;
  levelMap: Map<string, string>;
  onRemoved: (id: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "publish" | "delete">(null);
  const [error, setError] = useState<string | null>(null);

  const subjectLabel = draft.subject ? subjectMap.get(draft.subject) : null;
  const levelLabel = draft.level ? levelMap.get(draft.level) : null;
  // Body excerpt — first 200 chars on a single soft line. Long titles get
  // line-clamped at 2 lines so the row stays compact.
  const excerpt = draft.body.length > 200
    ? `${draft.body.slice(0, 200).trimEnd()}…`
    : draft.body;
  const cover = draft.attachments[0]?.url ?? null;

  const publish = async () => {
    if (busy) return;
    setBusy("publish");
    setError(null);
    try {
      const updated = await api<Post>(`/posts/${draft.id}`, {
        method: "PATCH",
        auth: true,
        body: { is_draft: false },
      });
      // Optimistically drop from the list, then drive the user to the
      // freshly-public post detail so they can verify what landed.
      onRemoved(draft.id);
      router.push(`/app/posts/${updated.id}`);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Publication impossible. Réessaie.";
      setError(message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (busy) return;
    if (!window.confirm("Supprimer ce brouillon ? Cette action est définitive.")) {
      return;
    }
    setBusy("delete");
    setError(null);
    try {
      await api<void>(`/posts/${draft.id}`, { method: "DELETE", auth: true });
      onRemoved(draft.id);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Suppression impossible. Réessaie.";
      setError(message);
      setBusy(null);
    }
  };

  return (
    <article className="card p-5 md:p-6">
      <div className="flex items-start gap-4">
        {cover && (
          <div className="hidden sm:block shrink-0 overflow-hidden rounded-lg border border-white/5 bg-surface-2">
            <Image
              src={cover}
              alt=""
              width={96}
              height={96}
              sizes="96px"
              className="w-24 h-24 object-cover"
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 mb-2 rounded-full bg-primary/15 text-primary text-[11px] uppercase tracking-wider px-2 py-0.5 font-semibold">
            <BookmarkPlus className="w-3 h-3" aria-hidden="true" />
            Brouillon
          </div>
          <h2 className="text-h3 text-white mb-1.5 line-clamp-2">
            {draft.title}
          </h2>
          <p className="text-body text-text leading-relaxed whitespace-pre-wrap line-clamp-3 mb-3">
            {excerpt}
          </p>
          {(subjectLabel || levelLabel) && (
            <div className="flex flex-wrap gap-2 mb-3">
              {subjectLabel && (
                <span className="chip chip-display">
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  {subjectLabel}
                </span>
              )}
              {levelLabel && (
                <span className="chip chip-display">
                  <GraduationCap className="w-3 h-3" aria-hidden="true" />
                  {levelLabel}
                </span>
              )}
            </div>
          )}
          <div className="text-caption text-text-muted">
            Modifié {timeAgo(draft.updated_at)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-white/5">
        <button
          type="button"
          onClick={publish}
          disabled={busy !== null}
          className="btn-primary text-sm py-2 px-4"
        >
          <Send className="w-4 h-4" />
          {busy === "publish" ? "Publication…" : "Publier"}
        </button>
        <Link
          href={`/app/posts/${draft.id}?edit=1`}
          className="btn-outline text-sm py-2 px-4"
          aria-label="Modifier le brouillon"
        >
          <Pencil className="w-4 h-4" />
          Modifier
        </Link>
        <button
          type="button"
          onClick={remove}
          disabled={busy !== null}
          className="btn-outline text-sm py-2 px-4 ml-auto text-[var(--danger)] hover:bg-white/5"
          aria-label="Supprimer le brouillon"
        >
          <Trash2 className="w-4 h-4" />
          {busy === "delete" ? "Suppression…" : "Supprimer"}
        </button>
      </div>

      {error && (
        <p className="field-error mt-3" role="alert" aria-live="polite">
          {error}
        </p>
      )}
    </article>
  );
}

function EmptyState() {
  return (
    <div className="card p-8 md:p-10 text-center">
      <div
        aria-hidden
        className="mx-auto mb-5 inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 text-primary"
      >
        <BookmarkPlus className="w-6 h-6" strokeWidth={1.8} />
      </div>
      <h2 className="text-h2 text-white mb-2">
        Aucun brouillon pour l'instant.
      </h2>
      <p className="text-body text-text-muted mb-6">
        Lance-toi avec un nouveau post — tu pourras l'enregistrer ici si tu
        veux le terminer plus tard.
      </p>
      <Link href="/app" className="btn-primary inline-flex items-center gap-2">
        Retour au fil
      </Link>
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "à l'instant";
  const m = Math.floor(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `il y a ${d} j`;
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
