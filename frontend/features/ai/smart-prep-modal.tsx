"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X, Loader2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { FieldError } from "@/components/ui/FieldError";
import { Select } from "@/components/ui/Select";
import { api, ApiError } from "@/lib/api/client";
import type {
  AiCreditInfo,
  ReferenceData,
  SmartPrepFormat,
  SmartPrepResponse,
} from "@/types/api";

/* ─────────────────────────────────────────────────────────────────────────────
 * <SmartPrepModal> — Phase 2.A first-AI-feature modal.
 *
 * Vertical form (not steps — simpler at 390 px, less chrome):
 *   1. Matière  (custom Select, reference subjects)
 *   2. Niveau   (custom Select, reference levels)
 *   3. Chapitre (text input, 5..200 chars, with counter)
 *   4. Format   (3 chip-radio buttons: Fiche / Quiz / Exercices)
 *   5. Contexte (textarea, ≤500 chars, optional)
 *
 * Submit → POST /ai/smart-prep → onGenerated(title, body) → close.
 *
 * Credits caption below the submit button refreshes on open (GET /ai/credits).
 * When credits === 0 the body is replaced by a "paywall" panel with an email
 * collector (no backend wiring — just `e.preventDefault()` + thank-you state).
 * ────────────────────────────────────────────────────────────────────────── */

type Props = {
  open: boolean;
  onClose: () => void;
  reference: ReferenceData;
  /** Called with the generated `{title, body}` once the user confirms. The
   *  parent (composer) drops them into the form fields and closes the modal. */
  onGenerated: (title: string, body: string) => void;
  /** Optional fallback used to seed the credits caption before the GET
   *  /ai/credits call resolves. Shows "—" if both are missing. */
  initialCredits?: number;
};

const CHAPITRE_MIN = 5;
const CHAPITRE_MAX = 200;
const CONTEXT_MAX = 500;

const FORMAT_OPTIONS: { value: SmartPrepFormat; label: string; hint: string }[] = [
  { value: "fiche", label: "Fiche", hint: "Cours structuré" },
  { value: "quiz", label: "Quiz", hint: "Questions / réponses" },
  { value: "exercices", label: "Exercices", hint: "Activités à faire" },
];

export function SmartPrepModal({
  open,
  onClose,
  reference,
  onGenerated,
  initialCredits,
}: Props) {
  const [subject, setSubject] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [chapitre, setChapitre] = useState("");
  const [format, setFormat] = useState<SmartPrepFormat>("fiche");
  const [context, setContext] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [credits, setCredits] = useState<number | null>(
    typeof initialCredits === "number" ? initialCredits : null,
  );

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const firstFieldRef = useRef<HTMLButtonElement | null>(null);

  // Body scroll-lock + Esc to close
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, submitting]);

  // Fetch credits on open — keeps the caption accurate without relying on
  // whatever stale Profile object the parent loaded with the page.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api<AiCreditInfo>("/ai/credits", { auth: true })
      .then((data) => {
        if (!cancelled) setCredits(data.credits_remaining);
      })
      .catch(() => {
        // Silent — the caption falls back to whatever we have (initialCredits
        // or null). Showing an error here would over-rotate on a transient.
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Reset form when the modal closes so the next open is clean. Don't reset
  // credits — they're a remote read; let the next open refresh them.
  useEffect(() => {
    if (open) return;
    setSubject(null);
    setLevel(null);
    setChapitre("");
    setFormat("fiche");
    setContext("");
    setError(null);
    setSubmitting(false);
  }, [open]);

  const subjectOptions = useMemo(
    () => reference.subjects.map((s) => ({ value: s.id, label: s.label })),
    [reference.subjects],
  );
  const levelOptions = useMemo(
    () => reference.levels.map((l) => ({ value: l.id, label: l.label })),
    [reference.levels],
  );

  const chapitreCount = chapitre.length;
  const chapitreNearMax = chapitreCount > CHAPITRE_MAX * 0.9;
  const contextCount = context.length;
  const contextNearMax = contextCount > CONTEXT_MAX * 0.9;

  const validate = useCallback((): string | null => {
    if (!subject) return "Choisis une matière.";
    if (!level) return "Choisis un niveau.";
    const trimmed = chapitre.trim();
    if (trimmed.length < CHAPITRE_MIN) {
      return `Le chapitre doit faire au moins ${CHAPITRE_MIN} caractères.`;
    }
    if (trimmed.length > CHAPITRE_MAX) {
      return `Le chapitre dépasse ${CHAPITRE_MAX} caractères.`;
    }
    if (context.length > CONTEXT_MAX) {
      return `Le contexte dépasse ${CONTEXT_MAX} caractères.`;
    }
    return null;
  }, [subject, level, chapitre, context]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const v = validate();
    if (v) {
      setError(v);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result = await api<SmartPrepResponse>("/ai/smart-prep", {
        method: "POST",
        auth: true,
        body: {
          subject,
          level,
          chapitre: chapitre.trim(),
          format,
          additional_context: context.trim() || null,
        },
      });
      setCredits(result.credits_remaining);
      onGenerated(result.title, result.body);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        // Paywall — flip the body to the "credits exhausted" panel by
        // setting credits to 0. The user sees the email collector instead
        // of the form on the next render.
        setCredits(0);
      } else {
        const message =
          err instanceof ApiError
            ? err.message
            : "Une erreur est survenue. Réessaie dans un instant.";
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const paywall = credits === 0;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              if (!submitting) onClose();
            }}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm"
            aria-hidden="true"
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="smart-prep-title"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-[81] mx-auto max-w-xl card p-6 md:p-7 max-h-[92vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => {
                if (!submitting) onClose();
              }}
              aria-label="Fermer"
              disabled={submitting}
              className="absolute top-3 right-3 inline-flex items-center justify-center w-9 h-9 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-flex items-center gap-2 mb-2 text-primary">
              <Sparkles className="w-5 h-5" />
              <span className="text-caption font-semibold uppercase tracking-wide">
                Smart Prep
              </span>
            </div>

            <h3 id="smart-prep-title" className="text-h2 text-white mb-1">
              Créer une ressource avec l&apos;IA
            </h3>
            <p className="text-body text-text-muted mb-5">
              Choisis ta matière, ton niveau et un chapitre — l&apos;IA rédige
              une première version que tu peux relire et publier.
            </p>

            {paywall ? (
              <PaywallPanel onClose={onClose} />
            ) : (
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-caption text-white/70 mb-1.5">
                      Matière <span className="text-[var(--danger)]">*</span>
                    </label>
                    <Select
                      value={subject}
                      onChange={setSubject}
                      options={subjectOptions}
                      placeholder="Choisis une matière"
                    />
                  </div>
                  <div>
                    <label className="block text-caption text-white/70 mb-1.5">
                      Niveau <span className="text-[var(--danger)]">*</span>
                    </label>
                    <Select
                      value={level}
                      onChange={setLevel}
                      options={levelOptions}
                      placeholder="Choisis un niveau"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="smart-prep-chapitre"
                    className="block text-caption text-white/70 mb-1.5"
                  >
                    Chapitre <span className="text-[var(--danger)]">*</span>
                  </label>
                  <input
                    id="smart-prep-chapitre"
                    ref={firstFieldRef as never}
                    type="text"
                    value={chapitre}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setChapitre(e.target.value)
                    }
                    maxLength={CHAPITRE_MAX}
                    placeholder="ex. Le théorème de Pythagore"
                    className="input"
                  />
                  <div
                    className={`mt-1 text-caption text-right ${
                      chapitreNearMax ? "text-[var(--danger)]" : "text-text-muted"
                    }`}
                    aria-live="polite"
                  >
                    {chapitreCount}/{CHAPITRE_MAX}
                  </div>
                </div>

                <div>
                  <span className="block text-caption text-white/70 mb-2">
                    Format <span className="text-[var(--danger)]">*</span>
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Format"
                    className="flex flex-wrap gap-2"
                  >
                    {FORMAT_OPTIONS.map((opt) => {
                      const active = opt.value === format;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setFormat(opt.value)}
                          className={`chip chip-select ${active ? "chip-active" : ""}`}
                        >
                          <span className="font-semibold">{opt.label}</span>
                          <span
                            className={
                              active
                                ? "text-bg/70 text-caption"
                                : "text-text-muted text-caption"
                            }
                          >
                            · {opt.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="smart-prep-context"
                    className="block text-caption text-white/70 mb-1.5"
                  >
                    Contexte supplémentaire{" "}
                    <span className="text-text-muted">(facultatif)</span>
                  </label>
                  <textarea
                    id="smart-prep-context"
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    maxLength={CONTEXT_MAX}
                    placeholder="ex. pour des élèves en difficulté, en 30 min"
                    className="textarea resize-none"
                    rows={3}
                  />
                  <div
                    className={`mt-1 text-caption text-right ${
                      contextNearMax ? "text-[var(--danger)]" : "text-text-muted"
                    }`}
                    aria-live="polite"
                  >
                    {contextCount}/{CONTEXT_MAX}
                  </div>
                </div>

                <FieldError>{error}</FieldError>

                <div className="pt-1 flex flex-col gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary w-full text-sm py-3 px-5"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Génération en cours… (~10-30s)</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Générer</span>
                      </>
                    )}
                  </button>
                  <p className="text-caption text-text-muted text-center">
                    {credits === null
                      ? "Tes crédits gratuits se chargent…"
                      : credits > 0
                        ? `Il te reste ${credits} crédit${credits > 1 ? "s" : ""} gratuit${
                            credits > 1 ? "s" : ""
                          }.`
                        : "Tu as utilisé tes 5 crédits gratuits."}
                  </p>
                </div>
              </form>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <PaywallPanel> — rendered in place of the form when credits === 0.
 * Mirrors the "tease modal" pattern: a friendly message + email collector
 * that resolves client-side to a thank-you state. No backend wiring.
 * ────────────────────────────────────────────────────────────────────────── */
function PaywallPanel({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return;
    setSent(true);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-primary/30 bg-primary/10 text-text p-4">
        <p className="text-body text-white font-semibold mb-1">
          Tu as utilisé tes 5 crédits gratuits.
        </p>
        <p className="text-caption text-text">
          Premium bientôt — laisse-nous ton email et on te prévient quand les
          crédits supplémentaires sont disponibles.
        </p>
      </div>

      {sent ? (
        <div
          role="status"
          className="rounded-xl border border-primary/40 bg-primary/10 text-primary text-body px-4 py-3"
        >
          Merci ! On te prévient dès que c&apos;est prêt.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-2">
          <label
            htmlFor="smart-prep-paywall-email"
            className="block text-caption text-white/70"
          >
            Tiens-moi au courant
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="smart-prep-paywall-email"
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

      <div className="pt-1">
        <button
          type="button"
          onClick={onClose}
          className="btn-outline w-full text-sm py-2.5 px-4"
        >
          Fermer
        </button>
      </div>
    </div>
  );
}
