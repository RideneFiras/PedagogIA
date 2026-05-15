"use client";

import { useCallback, useMemo, useState } from "react";

/**
 * Map of field-name → error message (or undefined when the field is clean).
 * Generic so consuming forms can pin it to their own field-name union if they want.
 */
export type FieldErrors = Record<string, string | undefined>;

export type UseFieldErrorsReturn<T extends FieldErrors> = {
  errors: T;
  setError: (field: keyof T, message: string | undefined) => void;
  setErrors: (next: T) => void;
  clear: (field: keyof T) => void;
  clearAll: () => void;
  hasErrors: boolean;
  /** Ordered, non-empty messages — ready for <FormSummary errors={summary} />. */
  summary: string[];
};

/**
 * Thin useState wrapper for form-field errors. No external state lib.
 * Pass an initial map (defaults to empty) and read/mutate via the returned helpers.
 */
export function useFieldErrors<T extends FieldErrors = FieldErrors>(
  initial?: T,
): UseFieldErrorsReturn<T> {
  const [errors, setAll] = useState<T>((initial ?? ({} as T)) as T);

  const setError = useCallback((field: keyof T, message: string | undefined) => {
    setAll((prev) => ({ ...prev, [field]: message }) as T);
  }, []);

  const setErrors = useCallback((next: T) => {
    setAll(next);
  }, []);

  const clear = useCallback((field: keyof T) => {
    setAll((prev) => ({ ...prev, [field]: undefined }) as T);
  }, []);

  const clearAll = useCallback(() => {
    setAll({} as T);
  }, []);

  const summary = useMemo(
    () =>
      Object.values(errors).filter(
        (m): m is string => typeof m === "string" && m.length > 0,
      ),
    [errors],
  );

  return {
    errors,
    setError,
    setErrors,
    clear,
    clearAll,
    hasErrors: summary.length > 0,
    summary,
  };
}
