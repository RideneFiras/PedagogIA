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
import { BookmarkPlus, Check, Send, Pencil, Sparkles } from "lucide-react";

import { ImageUpload, type UploadedImage } from "@/components/ui/ImageUpload";
import { Select } from "@/components/ui/Select";
import { FormSummary } from "@/components/ui/FieldError";
import { SmartPrepModal } from "@/features/ai/smart-prep-modal";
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
                      <span>Créer avec l&apos;IA</span>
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

      <SmartPrepModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        reference={reference}
        onGenerated={(generatedTitle, generatedBody) => {
          // Drop the AI output into the composer so the user can review,
          // tweak, then either Publier or Enregistrer comme brouillon. We
          // overwrite whatever was in the title / body fields — that's the
          // intent of "Créer avec l'IA" (the user can always undo with
          // Annuler if they had unsaved work).
          setTitle(generatedTitle);
          setBody(generatedBody);
          setExpanded(true);
          errors.clearAll();
          setAiOpen(false);
        }}
      />
    </>
  );
}

function makeDraftId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

