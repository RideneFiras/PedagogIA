import { NextResponse } from "next/server";

import { supabaseServer } from "@/lib/supabase/server";

/**
 * Supabase OAuth callback.
 *
 * The provider (Google) redirects here with `?code=...&next=...`.
 * We exchange the code for a session (sets the auth cookies), then redirect
 * the user to `next` (default `/app`).
 *
 * Whitelist this URL in Supabase: Authentication → URL Configuration →
 *   http://localhost:3010/auth/callback   (dev)
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/app";

  if (!code) {
    return NextResponse.redirect(new URL("/?auth_error=missing_code", request.url));
  }

  const supabase = supabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    // Never echo the raw error to the URL — keep the redirect generic.
    return NextResponse.redirect(new URL("/?auth_error=exchange_failed", request.url));
  }

  return NextResponse.redirect(new URL(next, request.url));
}
