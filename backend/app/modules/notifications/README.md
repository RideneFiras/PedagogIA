# Module — Notifications

## Purpose
In-app notifications for likes (and other reactions), comments, and follows. Surfaces the "what happened while I was away" signal that pulls teachers back to the app. Rendered as **sentences** in French (CLAUDE.md §1 — never as numeric badges in copy); the table only stores the structured shape and the frontend composes the phrase on read.

## Public surface

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET  | `/me/notifications`                  | required | Paged list, newest first. `?limit=` (≤50, default 20) + `?offset=` (≤10_000). Returns `Page[NotificationOut]`. |
| GET  | `/me/notifications/unread-count`     | required | `{ "count": <int> }`. Polled by the sidebar bell every 30s. |
| POST | `/me/notifications/{id}/read`        | required | Mark one as read. 204 No Content. 404 if not owned by caller. Idempotent. |
| POST | `/me/notifications/read-all`         | required | Bulk mark. Returns `{ "count": <int> }` — the number that just flipped. |

### Response — `NotificationOut`

```jsonc
{
  "id": "5f1c…",
  "kind": "like",                  // 'like' | 'comment' | 'follow'
  "created_at": "2026-05-18T09:14:22.103Z",
  "read_at": null,                 // null = unread; timestamp = read
  "actor": { "id": "…", "full_name": "Khadija Ben Salah", "school": "…", "avatar_url": "…" },
  "post": { "id": "…", "title": "Fractions — séance 3" },   // null for kind=follow
  "comment_excerpt": null          // first 80 chars for kind=comment, else null
}
```

## Data

- `models.Notification` — id, recipient_id, actor_id, kind (enum), post_id (nullable), comment_id (nullable), read_at (nullable), created_at.
- `migrations/0008_notifications.sql` — table + 2 indexes + RLS. Idempotent.
- Enum `public.notification_kind` = `like | comment | follow`. **Reactions beyond like (1.5.C) also map to `kind='like'`** for simplicity — one notification per reaction event regardless of kind. The frontend renders "X a réagi à ta publication" vs "X a aimé ta publication" based on the actor's CURRENT reaction (looked up separately), not on the notification row.
- Indexes:
  - `notifications_recipient_idx (recipient_id, created_at desc)` — paginated list
  - `notifications_recipient_unread_idx (recipient_id) where read_at is null` — partial, powers the bell unread count
- RLS: SELECT/UPDATE only own (`auth.uid() = recipient_id`); INSERT only as actor (`auth.uid() = actor_id`); no DELETE policy (no user-facing clear in v1).

## Dependencies

- `profiles.models.Profile` — both FKs (recipient + actor) cascade on profile delete.
- `posts.models.Post` — `post_id` FK; cascade on post delete.
- `comments.models.Comment` — `comment_id` FK; cascade on comment delete.
- `posts.schemas.AuthorMini` — reused on the wire as `NotificationOut.actor`.
- **Triggered by** (write side):
  - `likes.service.toggle` — on INSERT or kind-switch (NOT on remove)
  - `follows.service.follow` — when an actual row is inserted (not on idempotent no-op)
  - `comments.service.create` — on every successful comment

## Conventions / gotchas

- **Sentence-form rule (CLAUDE.md §1).** Notification copy NEVER contains a number. The bell may render a dot indicator for "you have unread" but the count itself stays out of user-facing text. Backend just ships data; the frontend composes the sentence.
- **Self-notify is suppressed.** `service.create` early-returns when `actor_id == recipient_id` (a user liking / commenting on their own post doesn't generate a bell entry).
- **Dedup window (24h) for `like` + `follow`.** Repeat events from the same actor on the same target inside the window are silently dropped. Prevents like-toggle / kind-switch / refollow spam. `comment` is NEVER deduped — every comment is its own event.
- **Failure isolation.** `service.create` swallows errors (logs + continues). A notification write must NEVER block the underlying user action. Callers (likes / comments / follows) additionally wrap the call in try/except as a second line of defense.
- **No service-role insert path.** Inserts come from the FastAPI services running under the actor's bearer token; the RLS `with check (auth.uid() = actor_id)` policy gates them. No anon insert.
- **No real-time push in v1.** The frontend polls `/unread-count` every 30s. Switching to Supabase Realtime is a Phase 2 polish (the schema is already shaped for it — listen on `public.notifications` filtered by `recipient_id`).
- **Auto-mark-as-read on the list page** is implemented frontend-side (a 2s timer after mount calls `/read-all`). The endpoint is idempotent so a second call is a no-op.
- **Reactions kind isn't stored on the notification.** We deliberately reuse `kind='like'` for every reaction event to keep the dedup window meaningful (otherwise switching from ❤️ to 🎓 would create two notifications).
- Rate-limited via slowapi: list `60/min`, unread-count `120/min` (polling), mark single `60/min`, mark-all `12/min`. See `backend/app/main.py`.

## Hand-off

- 1.5.I (Direct messages) should mirror this module's bell-dot + sidebar pattern for the Messages tab — same visual idiom (dot indicator, no count), same polling shape if Realtime isn't ready yet.
