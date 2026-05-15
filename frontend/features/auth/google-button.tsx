"use client";

import { LogIn } from "lucide-react";
import { useState } from "react";

import { signInWithGoogle } from "@/features/auth/signin";

type Variant = "primary" | "outline" | "pill";
type Size = "md" | "lg";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-primary text-bg hover:bg-primary/90 font-semibold shadow-[0_8px_24px_-8px_rgba(38,188,158,0.6)]",
  outline:
    "bg-transparent text-white border border-white/40 hover:border-white hover:bg-white/5 font-semibold",
  pill:
    "bg-transparent text-white border border-white/40 hover:border-white hover:bg-white/5 font-semibold",
};

const SIZE_CLASSES: Record<Size, string> = {
  md: "px-4 py-2 text-sm rounded-full gap-1.5",
  lg: "px-6 py-3 text-base rounded-full gap-2",
};

type Props = {
  label?: string;
  next?: string;
  variant?: Variant;
  size?: Size;
  withIcon?: boolean;
  className?: string;
};

export function GoogleButton({
  label = "Continuer avec Google",
  next = "/app",
  variant = "primary",
  size = "md",
  withIcon = true,
  className = "",
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onClick = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle(next);
      // Supabase navigates the page; we won't reach the line below.
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Une erreur est survenue. Réessaie.",
      );
      setLoading(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        aria-label={label}
        className={`inline-flex items-center justify-center transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      >
        {withIcon && (
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"
            />
            <path
              fill="#34A853"
              d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
            />
            <path
              fill="#FBBC05"
              d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.997 8.997 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z"
            />
            <path
              fill="#EA4335"
              d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.167 6.656 3.58 9 3.58z"
            />
          </svg>
        )}
        {!withIcon && <LogIn className="w-4 h-4" aria-hidden="true" />}
        <span>{loading ? "Chargement…" : label}</span>
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-400 font-medium">
          {error}
        </span>
      )}
    </div>
  );
}
