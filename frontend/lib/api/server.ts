import "server-only";

import { env } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";

import { ApiError } from "@/lib/api/errors";

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  cache?: RequestCache;
  next?: { revalidate?: number; tags?: string[] };
};

/**
 * Server-side fetch to the FastAPI backend.
 * Reads the Supabase access token from cookies and forwards it as a Bearer.
 * Use this inside Server Components, Server Actions, and Route Handlers.
 */
export async function apiServer<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const { method = "GET", body, cache, next } = opts;
  const supabase = supabaseServer();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${env.API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache,
    next,
  });

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const json = text ? safeJson(text) : undefined;

  if (!res.ok) {
    throw new ApiError(extractMessage(json, res.status), res.status, json ?? text);
  }

  return json as T;
}

/** Variant that returns `null` on 404 instead of throwing. */
export async function apiServerOrNull<T>(path: string, opts: Options = {}): Promise<T | null> {
  try {
    return await apiServer<T>(path, opts);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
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
