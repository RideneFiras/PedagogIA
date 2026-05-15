import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

import { env } from "@/lib/env";

/**
 * Server-side Supabase client wired into the Next.js cookies API.
 * Use this inside Server Components, Server Actions, and Route Handlers.
 */
export function supabaseServer() {
  const cookieStore = cookies();
  return createServerClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: { path?: string; maxAge?: number }) {
        try {
          cookieStore.set({ name, value, ...options });
        } catch {
          // RSC contexts don't permit cookie mutation — Supabase handles refresh
          // via middleware instead. Safe to swallow.
        }
      },
      remove(name: string, options: { path?: string }) {
        try {
          cookieStore.set({ name, value: "", ...options });
        } catch {
          // see above
        }
      },
    },
  });
}
