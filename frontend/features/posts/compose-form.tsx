"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { BookmarkPlus, Check, Send, Pencil, Sparkles, X } from "lucide-react";

import { ImageUpload, type UploadedImage } from "@/components/ui/ImageUpload";
import { Select } from "@/components/ui/Select";
import { FormSummary } from "@/components/ui/FieldError";
import { useFieldErrors } from "@/hooks/useFieldErrors";
import { api, ApiError } from "@/lib/api/client";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { Post, ReferenceData } from "@/types/api";

type Props = {
  reference: ReferenceData;
  onPostCreated: (post: Post) => void;
};

type FormErrors = {
  title?: string;
  body?: string;
  submit?: string;
};

const TITLE_MAX = 200;

export function ComposeForm({ reference, onPostCreated }: Props) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  // Stable draft id per composer session — folder name in the storage bucket.
  // Reset alongside the rest of the form after a successful publish.
  const [draftId, setDraftId] = useState<string>(() => makeDraftId());
  const [submitting, setSubmitting] = useState(false);
  // "publish" vs "draft" — drives the visible label / disabled state on the
  // primary CTAs so the user knows WHICH button they hit. Cleared at the end
  // of the request, regardless of outcome.
  const [submitMode, setSubmitMode] = useState<"publish" | "draft" | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  // Inline success after "Enregistrer comme brouillon". Auto-clears after ~4s
  // (the same heuristic the feed's post-published toast uses).
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);

  const errors = useFieldErrors<FormErrors>();

  // Resolve the current user id once — needed for the storage path RLS check.
  useEffect(() => {
    let cancelled = false;
    const supabase = supabaseBrowser();
    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      setUserId(data.user?.id ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const uploading = useMemo(
    () => images.some((img) => !img.url),
    [images],
  );

  // Auto-grow textarea by syncing height to scrollHeight on each change.
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const autoGrow = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 160)}px`;
  }, []);
  useEffect(() => {
    if (expanded) autoGrow();
  }, [expanded, body, autoGrow]);

  // Auto-dismiss the "Brouillon enregistré" toast after a few seconds. Reset
  // on each new save (the timestamp changes), and cleared on unmount.
  useEffect(() => {
    if (draftSavedAt === null) return;
    const t = window.setTimeout(() => setDraftSavedAt(null), 4000);
    return () => window.clearTimeout(t);
  }, [draftSavedAt]);

  const reset = () => {
    setTitle("");
    setBody("");
    setSubject(null);
    setLevel(null);
    setImages([]);
    setDraftId(makeDraftId());
    setExpanded(false);
    errors.clearAll();
  };

  const onTitleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
    if (errors.errors.title) errors.clear("title");
  };

  const onBodyChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setBody(e.target.value);
    if (errors.errors.body) errors.clear("body");
  };

  const submit = async (isDraft: boolean) => {
    if (submitting) return;
    errors.clearAll();
    setDraftSavedAt(null);

    const next: FormErrors = {};
    if (title.trim().length < 3) {
      next.title = "Le titre doit faire au moins 3 caractères.";
    }
    if (body.trim().length < 1) {
      next.body = "Le contenu ne peut pas être vide.";
    }
    if (next.title || next.body) {
      errors.setErrors(next);
      return;
    }

    if (uploading) {
      errors.setError(
        "submit",
        "Patiente le temps que les images finissent de se téléverser.",
      );
      return;
    }

    setSubmitting(true);
    setSubmitMode(isDraft ? "draft" : "publish");
    try {
      const post = await api<Post>("/posts", {
        method: "POST",
        auth: true,
        body: {
          title: title.trim(),
          body: body.trim(),
          subject: subject || null,
          level: level || null,
          attachment_urls: images.map((i) => i.url).filter(Boolean),
          is_draft: isDraft,
        },
      });
      if (isDraft) {
        // Drafts don't belong in the feed — keep the composer collapsed but
        // surface the saved-state inline so the user knows it landed.
        reset();
        setDraftSavedAt(Date.now());
      } else {
        onPostCreated(post);
        reset();
      }
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Une erreur est survenue. Réessaie.";
      errors.setError("submit", message);
    } finally {
      setSubmitting(false);
      setSubmitMode(null);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    // Default form submission (Enter on the title input, primary CTA click)
    // always publishes — drafts require an explicit click on the dedicated
    // button below.
    e.preventDefault();
    void submit(false);
  };

  const subjectOptions = reference.subjects.map((s) => ({
    value: s.id,
    label: s.label,
  }));
  const levelOptions = reference.levels.map((l) => ({
    value: l.id,
    label: l.label,
  }));

  const titleCount = title.length;
  const titleOverWarn = titleCount > TITLE_MAX * 0.9;

  return (
    <>
      <form id="compose-form" onSubmit={onSubmit} className="card p-5 md:p-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="hidden sm:inline-flex h-10 w-10 shrink-0 rounded-xl items-center justify-center border border-primary/30 bg-primary/10 text-primary"
          >
            <Pencil className="w-4 h-4" />
          </span>
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={title}
              onFocus={() => setExpanded(true)}
              onChange={onTitleChange}
              maxLength={TITLE_MAX}
              placeholder="Partage une fiche, une astuce, une question…"
              aria-invalid={errors.errors.title ? true : undefined}
              aria-describedby={errors.errors.title ? "compose-title-error" : undefined}
              className="w-full bg-transparent text-white text-base md:text-lg font-semibold placeholder:text-text-muted/80 focus:outline-none pt-2"
            />
            {expanded && (
              <div
                className={`mt-1 text-caption text-right ${
                  titleOverWarn ? "text-[var(--danger)]" : "text-text-muted"
                }`}
                aria-live="polite"
              >
                {titleCount}/{TITLE_MAX}
              </div>
            )}
            {errors.errors.title && (
              <p
                id="compose-title-error"
                className="field-error"
                role="alert"
                aria-live="polite"
              >
                {errors.errors.title}
              </p>
            )}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              key="expanded"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="mt-4 space-y-4">
                <div>
                  <textarea
                    id="compose-body"
                    ref={textareaRef}
                    value={body}
                    onChange={onBodyChange}
                    onInput={autoGrow}
                    maxLength={20000}
                    placeholder="Détaille ta ressource — contexte, objectifs, ce qui a marché dans ta classe…"
                    aria-invalid={errors.errors.body ? true : undefined}
                    aria-describedby={
                      errors.errors.body ? "compose-body-error" : undefined
                    }
                    className="textarea resize-none overflow-hidden"
                    style={{ minHeight: 160 }}
                  />
                  {errors.errors.body && (
                    <p
                      id="compose-body-error"
                      className="field-error"
                      role="alert"
                      aria-live="polite"
                    >
                      {errors.errors.body}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    value={subject}
                    onChange={(v) => setSubject(v)}
                    options={subjectOptions}
                    placeholder="Matière (facultatif)"
                    clearable
                  />
                  <Select
                    value={level}
                    onChange={(v) => setLevel(v)}
                    options={levelOptions}
                    placeholder="Niveau (facultatif)"
                    clearable
                  />
                </div>

                {userId && (
                  <ImageUpload
                    userId={userId}
                    postDraftId={draftId}
                    maxImages={4}
                    images={images}
                    onChange={setImages}
                  />
                )}

                {errors.hasErrors && errors.summary.length > 0 && (
                  <FormSummary errors={errors.summary} />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAiOpen(true)}
                      className="btn-outline text-sm py-2 px-4"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Créer avec l'IA — bientôt</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={reset}
                      className="btn-outline text-sm py-2 px-4"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => void submit(true)}
                      disabled={submitting || uploading}
                      className="btn-outline text-sm py-2 px-4"
                      aria-label="Enregistrer comme brouillon"
                    >
                      <BookmarkPlus className="w-4 h-4" />
                      {submitting && submitMode === "draft"
                        ? "Enregistrement…"
                        : "Enregistrer comme brouillon"}
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || uploading}
                      className="btn-primary text-sm py-2.5 px-5"
                    >
                      <Send className="w-4 h-4" />
                      {submitting && submitMode === "publish"
                        ? "Publication…"
                        : uploading
                          ? "Téléversement…"
                          : "Publier"}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Inline confirmation after "Enregistrer comme brouillon" — collapses
            back into the card after a few seconds so we don't keep stale
            success state around. Lives outside the AnimatePresence collapse
            so it stays visible after `reset()` shrinks the form. */}
        {draftSavedAt !== null && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 text-primary text-caption px-3 py-2"
          >
            <Check className="w-4 h-4" />
            <span>
              Brouillon enregistré.{" "}
              <Link
                href="/app/drafts"
                className="underline underline-offset-2 hover:text-white transition-colors"
              >
                Voir mes brouillons
              </Link>
            </span>
          </div>
        )}
      </form>

      <AiTeaseModal open={aiOpen} onClose={() => setAiOpen(false)} />
    </>
  );
}

function makeDraftId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <AiTeaseModal> — placeholder modal for the future composer-AI flow.
 * Mirrors the "demand a demo" pattern used on the landing: a friendly
 * description + a no-backend email collector that resolves to a thank-you
 * state client-side. No data leaves the page.
 * ────────────────────────────────────────────────────────────────────────── */
function AiTeaseModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const submitEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return;
    setSent(true);
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm"
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-tease-title"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-[81] mx-auto max-w-lg card p-6 md:p-7"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="absolute top-3 right-3 inline-flex items-center justify-center w-9 h-9 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-flex items-center gap-2 mb-3 text-primary">
              <Sparkles className="w-5 h-5" />
              <span className="text-caption font-semibold uppercase tracking-wide">
                Bientôt
              </span>
            </div>

            <h3 id="ai-tease-title" className="text-h2 text-white mb-3">
              Créer une ressource avec l'IA
            </h3>

            <p className="text-body text-text mb-4">
              Bientôt, tu pourras générer une fiche, un quiz ou des exercices
              en quelques clics, à partir des manuels tunisiens officiels.
            </p>

            <ol className="space-y-2 mb-5 text-body text-text">
              <li className="flex gap-3">
                <span className="inline-flex w-6 h-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary text-caption font-bold">
                  1
                </span>
                <span>Choisis ta matière, ton niveau, le module et le chapitre.</span>
              </li>
              <li className="flex gap-3">
                <span className="inline-flex w-6 h-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary text-caption font-bold">
                  2
                </span>
                <span>Sélectionne un format — fiche, quiz ou exercices.</span>
              </li>
              <li className="flex gap-3">
                <span className="inline-flex w-6 h-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary text-caption font-bold">
                  3
                </span>
                <span>
                  Enregistre comme brouillon ou publie tout de suite — chaque
                  génération consomme un crédit.
                </span>
              </li>
            </ol>

            {sent ? (
              <div
                role="status"
                className="rounded-xl border border-primary/40 bg-primary/10 text-primary text-body px-4 py-3"
              >
                Merci ! On te prévient dès que c'est prêt.
              </div>
            ) : (
              <form onSubmit={submitEmail} className="space-y-2">
                <label
                  htmlFor="ai-tease-email"
                  className="block text-caption text-white/70"
                >
                  Tiens-moi au courant
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="ai-tease-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ton.email@example.com"
                    className="input flex-1"
                    required
                  />
                  <button type="submit" className="btn-primary text-sm">
                    Envoyer
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
