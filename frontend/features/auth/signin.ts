"use client";

import { supabaseBrowser } from "@/lib/supabase/browser";

/**
 * Kicks off the Google OAuth flow.
 *
 * Returns the URL the user is redirected to (Supabase handles the actual
 * navigation via `redirectTo`). Callers don't need to await the return.
 */
export async function signInWithGoogle(next: string = "/app"): Promise<void> {
  const supabase = supabaseBrowser();
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: {
        // Force account-chooser so the user can pick which Google account to use.
        prompt: "select_account",
      },
    },
  });

  if (error) {
    // Bubble up so the calling button can surface a toast/alert.
    throw error;
  }
}

export async function signOut(): Promise<void> {
  const supabase = supabaseBrowser();
  await supabase.auth.signOut();
}
