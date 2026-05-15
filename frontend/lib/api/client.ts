"use client";

import { env } from "@/lib/env";
import { supabaseBrowser } from "@/lib/supabase/browser";

import { ApiError } from "@/lib/api/errors";

export { ApiError };

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** Force auth header even on otherwise-public endpoints. */
  auth?: boolean;
  /** Abort signal for fetch. */
  signal?: AbortSignal;
};

/**
 * Thin wrapper around fetch that:
 *  - prefixes NEXT_PUBLIC_API_URL
 *  - attaches the Supabase bearer token when the user is signed in (or forced)
 *  - parses JSON and surfaces ApiError on non-2xx
 *
 * Server-side calls should bypass this and use a server-only equivalent that
 * reads cookies — to be added when needed.
 */
export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const { method = "GET", body, auth = false, signal } = opts;
  const headers: Record<string, string> = { "Content-Type": "application/json" };

  // Attach token if available (or if explicitly required)
  const supabase = supabaseBrowser();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (auth) {
    throw new ApiError("Authentication required", 401, null);
  }

  const res = await fetch(`${env.API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  // 204 No Content
  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const json = text ? safeJson(text) : undefined;

  if (!res.ok) {
    throw new ApiError(extractMessage(json, res.status), res.status, json ?? text);
  }

  return json as T;
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
}

/** Extract a FastAPI-style `{ detail: string }` message; fall back to a status line. */
function extractMessage(json: unknown, status: number): string {
  if (json && typeof json === "object" && "detail" in json) {
    const detail = (json as { detail: unknown }).detail;
    if (typeof detail === "string" && detail.length > 0) return detail;
  }
  return `Request failed (${status})`;
}
