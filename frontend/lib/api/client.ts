"use client";

import { env } from "@/lib/env";
import { supabaseBrowser } from "@/lib/supabase/browser";

import { ApiError } from "@/lib/api/errors";
import type {
  AdminUser,
  BookmarkToggleResponse,
  Conversation,
  CreditTopUpResponse,
  Message,
  Page,
  Post,
  UnreadMessagesCount,
} from "@/types/api";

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

// ---------------------------------------------------------------------------
// Messages (Phase 1.5.I) — typed helpers around the generic `api()`.
// Kept here (not in a dedicated `lib/api/messages.ts`) to mirror the existing
// posture: a single thin wrapper plus a handful of typed call-sites is enough
// while the surface is small.
// ---------------------------------------------------------------------------

export function listConversations(
  { limit = 20, offset = 0 }: { limit?: number; offset?: number } = {},
): Promise<Page<Conversation>> {
  return api<Page<Conversation>>(
    `/me/conversations?limit=${limit}&offset=${offset}`,
    { auth: true },
  );
}

export function unreadMessagesCount(): Promise<UnreadMessagesCount> {
  return api<UnreadMessagesCount>("/me/conversations/unread-count", {
    auth: true,
  });
}

export function createConversation(other_id: string): Promise<Conversation> {
  return api<Conversation>("/conversations", {
    method: "POST",
    body: { other_id },
    auth: true,
  });
}

/**
 * Server-side / browser-side fetch of a conversation by id is not needed —
 * the conversation row comes back attached to either the create endpoint or
 * is available through the conversations list. Kept as a named export
 * anyway so call sites can be uniform; resolves by listing conversations
 * and finding the row (cheap — list endpoint is paged and indexed).
 */
export async function getConversation(
  id: string,
): Promise<Conversation | null> {
  const page = await listConversations({ limit: 50, offset: 0 });
  return page.items.find((c) => c.id === id) ?? null;
}

export function listMessages(
  conversationId: string,
  { limit = 50, offset = 0 }: { limit?: number; offset?: number } = {},
): Promise<Page<Message>> {
  return api<Page<Message>>(
    `/conversations/${conversationId}/messages?limit=${limit}&offset=${offset}`,
    { auth: true },
  );
}

export function sendMessage(
  conversationId: string,
  body: string,
): Promise<Message> {
  return api<Message>(`/conversations/${conversationId}/messages`, {
    method: "POST",
    body: { body },
    auth: true,
  });
}

// ---------------------------------------------------------------------------
// Bookmarks (Phase 1.5.H) — typed helpers around the generic `api()`.
// Bookmarks are auth-only: anon callers should never reach these helpers
// (the UI gates bookmark interactions on viewer identity), but `auth: true`
// keeps the wire layer honest if they ever do.
// ---------------------------------------------------------------------------

export function toggleBookmark(
  postId: string,
): Promise<BookmarkToggleResponse> {
  return api<BookmarkToggleResponse>(`/posts/${postId}/bookmark`, {
    method: "POST",
    auth: true,
  });
}

export function listBookmarks(
  { limit = 20, offset = 0 }: { limit?: number; offset?: number } = {},
): Promise<Page<Post>> {
  return api<Page<Post>>(
    `/me/bookmarks?limit=${limit}&offset=${offset}`,
    { auth: true },
  );
}

// ---------------------------------------------------------------------------
// Admin (Phase 2.C) — typed helpers around the generic `api()`. Every call
// is `auth: true` because the backend gates on `require_admin`. Non-admins
// receive a 403 here that surfaces as an `ApiError` to the caller.
// ---------------------------------------------------------------------------

export function listAdminUsers(
  {
    q,
    limit = 20,
    offset = 0,
  }: { q?: string; limit?: number; offset?: number } = {},
): Promise<Page<AdminUser>> {
  const params = new URLSearchParams();
  if (q && q.length > 0) params.set("q", q);
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return api<Page<AdminUser>>(`/admin/users?${params.toString()}`, {
    auth: true,
  });
}

export function getAdminUser(userId: string): Promise<AdminUser> {
  return api<AdminUser>(`/admin/users/${userId}`, { auth: true });
}

export function topUpCredits(
  userId: string,
  amount: number,
): Promise<CreditTopUpResponse> {
  return api<CreditTopUpResponse>(`/admin/users/${userId}/credits`, {
    method: "POST",
    body: { amount },
    auth: true,
  });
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
