"use client";

import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";

/* ─────────────────────────────────────────────────────────────────────────────
 * <FieldError> — inline message below a form control.
 * Consumes `.field-error` from globals.css. Pair with `aria-describedby={id}`
 * on the related input so screen readers tie the message to its field.
 * Renders nothing when `children` is empty so callers don't need `{err && ...}`.
 * ────────────────────────────────────────────────────────────────────────── */
export function FieldError({
  children,
  id,
}: {
  children?: ReactNode;
  id?: string;
}) {
  const isEmpty =
    children === undefined ||
    children === null ||
    children === false ||
    (typeof children === "string" && children.trim() === "");
  if (isEmpty) return null;

  return (
    <p className="field-error" role="alert" aria-live="polite" id={id}>
      <AlertCircle size={16} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
 * <FormSummary> — top-of-form recap shown on submit.
 * Consumes `.form-summary` from globals.css. Assertive aria so the announcement
 * happens immediately when the panel appears.
 * ────────────────────────────────────────────────────────────────────────── */
export function FormSummary({ errors }: { errors: string[] }) {
  if (!errors || errors.length === 0) return null;

  return (
    <div className="form-summary" role="alert" aria-live="assertive">
      <AlertCircle size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="flex-1">
        <strong>Vérifie ces champs avant de continuer :</strong>
        <ul className="mt-1 list-disc pl-5 space-y-0.5">
          {errors.map((message, i) => (
            <li key={i}>{message}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
