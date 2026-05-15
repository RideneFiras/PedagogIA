"use client";

import { createBrowserClient } from "@supabase/ssr";

import { env } from "@/lib/env";

// Lazily memoized so HMR doesn't blow up the auth state.
let _client: ReturnType<typeof createBrowserClient> | null = null;

export function supabaseBrowser() {
  if (_client) return _client;
  _client = createBrowserClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);
  return _client;
}
