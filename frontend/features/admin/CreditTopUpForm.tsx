"use client";

import { useState } from "react";
import { Check, Plus, Sparkles, X } from "lucide-react";

import { ApiError, topUpCredits } from "@/lib/api/client";

const MIN = 1;
const MAX = 100;

type Props = {
  userId: string;
  /** Pre-grant credits — displayed in the header card. */
  initialCredits: number;
};

/**
 * Credit top-up form — Phase 2.C.
 *
 * Optimistic: the counter ticks up the moment the admin clicks; rolls back
 * on error. A small inline banner stays visible after a success so the admin
 * has a positive confirmation (the action is otherwise silent — no toast
 * system in v1).
 */
export function CreditTopUpForm({ userId, initialCredits }: Props) {
  const [amount, setAmount] = useState<number>(5);
  const [credits, setCredits] = useState<number>(initialCredits);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAmountChange = (raw: string) => {
    // Allow empty while typing; clamp on blur / submit.
    if (raw === "") {
      setAmount(NaN);
      return;
    }
    const n = Number.parseInt(raw, 10);
    if (Number.isNaN(n)) return;
    setAmount(n);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const clamped = Math.min(Math.max(amount || 0, MIN), MAX);
    if (clamped < MIN || clamped > MAX) {
      setError(`Le montant doit être entre ${MIN} et ${MAX}.`);
      return;
    }

    const previous = credits;
    setBusy(true);
    setError(null);
    setSuccess(null);
    // Optimistic bump
    setCredits(previous + clamped);

    try {
      const res = await topUpCredits(userId, clamped);
      setCredits(res.credits_remaining);
      setSuccess(`Crédits ajoutés. Nouveau solde : ${res.credits_remaining}.`);
    } catch (err) {
      // Rollback
      setCredits(previous);
      const msg =
        err instanceof ApiError
          ? err.message
          : "Impossible d’ajouter les crédits.";
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card px-5 py-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-caption text-text-muted">Crédits IA restants</div>
          <div className="flex items-center gap-2 mt-1">
            <Sparkles
              className="w-5 h-5 text-primary"
              strokeWidth={1.8}
              aria-hidden
            />
            <span className="text-h2 text-white tabular-nums">{credits}</span>
          </div>
        </div>
      </div>

      <form onSubmit={submit} className="flex items-end gap-3">
        <label className="flex-1">
          <span className="text-caption text-text-muted block mb-1.5">
            Ajouter
          </span>
          <input
            type="number"
            min={MIN}
            max={MAX}
            step={1}
            value={Number.isNaN(amount) ? "" : amount}
            onChange={(e) => handleAmountChange(e.target.value)}
            className="input w-full"
            aria-label="Montant à ajouter"
            aria-invalid={error !== null}
            disabled={busy}
          />
        </label>
        <button
          type="submit"
          disabled={busy || amount < MIN || amount > MAX || Number.isNaN(amount)}
          className="btn-primary inline-flex items-center gap-2 h-11 px-4 disabled:opacity-60"
        >
          <Plus className="w-4 h-4" strokeWidth={2} aria-hidden />
          {busy
            ? "Ajout…"
            : `Ajouter ${Number.isNaN(amount) ? "" : amount} crédit${amount > 1 ? "s" : ""}`}
        </button>
      </form>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-200"
        >
          <X className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={2} aria-hidden />
          <span>{error}</span>
        </div>
      ) : null}
      {success ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-primary"
        >
          <Check
            className="w-4 h-4 mt-0.5 shrink-0"
            strokeWidth={2}
            aria-hidden
          />
          <span>{success}</span>
        </div>
      ) : null}

      <p className="text-caption text-text-muted">
        Montant entre {MIN} et {MAX}. Chaque ajout est tracé dans le journal
        d’audit.
      </p>
    </div>
  );
}
