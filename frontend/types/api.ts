// Shared API types. Mirror the Pydantic schemas in backend/app/modules/.
// Keep these manually in sync until we generate them from OpenAPI.

export type ReferenceLevel = { id: string; label: string; stage: string };
export type ReferenceSubject = { id: string; label: string; stages: string[] };
export type ReferenceRegion = { id: string; label: string };

export type ReferenceData = {
  version: string;
  levels: ReferenceLevel[];
  subjects: ReferenceSubject[];
  regions: ReferenceRegion[];
};

export type AuthorMini = {
  id: string;
  full_name: string;
  school: string | null;
  avatar_url: string | null;
};

export type Profile = {
  id: string;
  full_name: string;
  school: string | null;
  region: string | null;
  subjects: string[];
  levels: string[];
  bio: string | null;
  avatar_url: string | null;
  // Phase 1.5.E — social-graph counts + viewer flag. Optional / defaulted so
  // any legacy server response (no follows hydration) still typechecks.
  followers_count?: number;
  following_count?: number;
  following?: boolean;
  // Phase 2.A — Smart Prep free-tier counter. Optional / defaulted so legacy
  // responses without the field still typecheck and read as "full quota".
  ai_credits_remaining?: number;
  // Phase 2.C — admin role flag. Read-only on the wire (the backend never
  // trusts this for authorization; it's surfaced only so the frontend can
  // conditionally render the "Administration" sidebar entry). Optional so
  // any legacy response without the field reads as "not admin".
  is_admin?: boolean;
  created_at: string;
  updated_at: string;
};

// Phase 1.5.E — POST/DELETE `/profiles/{id}/follow` response shape.
export type FollowToggleResponse = {
  following: boolean;
  followers_count: number;
  following_count: number;
};

// Phase 1.5.E — one row in `/profiles/{id}/followers` and `/profiles/{id}/following`.
// Same shape for both lists; `author` is the counter-party either way.
export type FollowEdge = {
  author: AuthorMini;
  created_at: string;
};

export type PostAttachment = {
  id: string;
  url: string;
  position: number;
};

// Phase 1.5.C — reaction kinds. Mirrors the Postgres enum `public.reaction_kind`
// and the backend `ReactionKind` Literal in `app/modules/likes/schemas.py`.
// Keep all three in sync.
export type ReactionKind =
  | "like"
  | "heart"
  | "bravo"
  | "inspiring"
  | "same"
  | "applause";

export type Post = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  level: string | null;
  author: AuthorMini;
  likes_count: number;
  comments_count: number;
  liked_by_me: boolean;
  // Phase 1.5.C — per-kind counts (missing kinds = 0) + viewer's current
  // reaction. Optional / nullable so legacy responses still typecheck.
  reactions_summary?: Record<string, number>;
  my_reaction?: ReactionKind | null;
  // Phase 1.5.H — bookmarks. True when the viewer has saved this post to
  // their "Mes ressources" tab. Optional / defaulted to false in the UI so
  // legacy responses (no bookmarks hydration) still typecheck and read as
  // "not bookmarked".
  bookmarked_by_me?: boolean;
  attachments: PostAttachment[];
  is_draft: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Comment = {
  id: string;
  post_id: string;
  author: AuthorMini;
  body: string;
  created_at: string;
};

export type Page<T> = {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
};

// Phase 1.5.D — one row in the "who reacted" modal. Mirrors `ReactorOut`
// in `backend/app/modules/likes/schemas.py`.
export type Reactor = {
  author: AuthorMini;
  kind: ReactionKind;
  created_at: string;
};

// Phase 1.5.F — in-app notifications. Mirrors `NotificationKind` Literal +
// `NotificationOut` Pydantic shapes in
// `backend/app/modules/notifications/schemas.py`. Keep both in sync.
//
// Reactions beyond plain like (1.5.C) all map to `kind: "like"` on the wire
// for dedup-window simplicity — the frontend renders "X a réagi à ta
// publication" if the actor's current reaction != 'like', else "X a aimé".
export type NotificationKind = "like" | "comment" | "follow";

export type PostMini = {
  id: string;
  title: string;
};

export type Notification = {
  id: string;
  kind: NotificationKind;
  created_at: string;
  read_at: string | null;
  actor: AuthorMini;
  // null on `kind: 'follow'` (no post involved) and on any post the backend
  // could no longer resolve. CASCADE means a deleted post takes the
  // notification with it, so in practice this is `null` only for follow.
  post: PostMini | null;
  // First 80 chars of the comment body, only for `kind: 'comment'`. null
  // otherwise.
  comment_excerpt: string | null;
};

export type UnreadCount = { count: number };
export type MarkAllReadResponse = { count: number };

// Phase 1.5.I — direct messages. Mirrors backend
// `app/modules/messages/schemas.py`. Keep both in sync.
export type Message = {
  id: string;
  conversation_id: string;
  sender: AuthorMini;
  body: string;
  // null while unread; ISO timestamp once the recipient opens the thread.
  read_at: string | null;
  created_at: string;
};

export type Conversation = {
  id: string;
  // Always the counter-party from the caller's POV — the caller never appears
  // as `other_participant`.
  other_participant: AuthorMini;
  // null on a freshly-created (empty) conversation.
  last_message: Message | null;
  // Unread messages NOT sent by the caller. Drives the per-row dot.
  unread_count: number;
  last_message_at: string;
  created_at: string;
};

export type UnreadMessagesCount = { count: number };

// Phase 1.5.H — POST `/posts/{id}/bookmark` response shape. Single boolean —
// `true` after insert, `false` after delete. Counts are intentionally absent
// (bookmarks are private; no public "X saved this" surface in v1).
export type BookmarkToggleResponse = { bookmarked: boolean };

// Phase 2.A — Smart Prep AI feature. Mirrors backend `app/modules/ai/schemas.py`.
export type SmartPrepFormat = "fiche" | "quiz" | "exercices";

export type SmartPrepRequest = {
  subject: string;
  level: string;
  chapitre: string;
  format: SmartPrepFormat;
  additional_context?: string | null;
};

export type SmartPrepResponse = {
  title: string;
  body: string;
  credits_remaining: number;
};

export type AiCreditInfo = { credits_remaining: number };

// Phase 2.C — admin panel. Mirrors backend `app/modules/admin/schemas.py`.
// `AdminUserOut` is one row of the admin users table / one detail body.
// `last_post_at` / `last_active` are null for teachers with no posts /
// comments yet (a brand-new profile sits at `last_active = profile.updated_at`).
export type AdminUser = {
  id: string;
  full_name: string;
  school: string | null;
  region: string | null;
  subjects: string[];
  levels: string[];
  bio: string | null;
  avatar_url: string | null;
  ai_credits_remaining: number;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
  post_count: number;
  last_post_at: string | null;
  last_active: string | null;
};

export type CreditTopUpResponse = {
  user_id: string;
  credits_remaining: number;
  granted_by: string;
  granted_at: string;
};
