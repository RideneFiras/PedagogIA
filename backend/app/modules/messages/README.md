# Module — Messages

## Purpose
1-to-1 direct messages between teachers (Phase 1.5.I). Messenger-style: two-party threads only, persistent conversations list, send + receive + read-ack. No group chats, no attachments, no reactions in v1 — see Hand-off for the v2 list.

## Public surface

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET  | `/me/conversations`                       | required | Paged conversations for the caller, sorted by `last_message_at` desc. `?limit=` (≤50, default 20), `?offset=` (≤10_000). |
| GET  | `/me/conversations/unread-count`          | required | `{count: int}` — total unread messages across all conversations. Polled by `<MessagesBell>` every 30s. |
| POST | `/conversations`                          | required | Body: `{other_id: uuid}` → returns existing OR newly-created `ConversationOut`. Idempotent. 400 self-DM, 404 if `other_id` profile doesn't exist. |
| GET  | `/conversations/{id}/messages`            | required | Paged thread, newest first. `?limit=` (≤50, default 50). **Side effect: marks every unread message NOT sent by the caller as read** (Messenger pattern). 404 if caller isn't a participant. |
| POST | `/conversations/{id}/messages`            | required | Body: `{body: str}` (1..4000 chars) → `MessageOut`. 404 if caller isn't a participant. |

### Why `/conversations/{id}/messages` and not `/messages?conversation=…`

The thread surface is conceptually "this conversation's transcript" — the conversation id is the *primary* identity, the messages are children. A flat `/messages` endpoint would beg "give me all messages in the system" and force every read to be filter-driven (easy to drift into a leak surface where forgetting the filter exposes someone else's thread). Nesting under `/conversations/{id}/` makes the participant check the natural first step (load the conv, verify membership, then list children) and lines up with how the RLS policy reads.

## Data

- `models.Conversation` — id, participant_a, participant_b, last_message_at (denormalized, bumped on every message insert), created_at. `participant_a != participant_b` enforced at the DB level.
- `models.Message` — id, conversation_id, sender_id, body (1..4000 char CHECK), read_at (nullable; null=unread), created_at.
- `migrations/0009_messages.sql` — both tables + indexes + RLS + grants. Idempotent.
- Indexes:
  - `conversations_pair_uq` on `(least(participant_a, participant_b), greatest(...))` — **unique pair index**, dedupes conversations between the same two people regardless of who started it.
  - `messages_conversation_idx (conversation_id, created_at desc)` — paginated thread.
  - `messages_unread_idx (conversation_id, sender_id) where read_at is null` — partial; powers the unread-count and mark-as-read queries.
- RLS:
  - `conversations`: SELECT/INSERT/UPDATE only when `auth.uid()` is one of the two participants. No DELETE policy.
  - `messages`: SELECT/INSERT only when `auth.uid()` is a participant of the parent conversation. UPDATE only when `auth.uid() <> sender_id` (recipient marks read; sender can't backfill).

## Dependencies

- `profiles.models.Profile` — both participant FKs + `sender_id` FK; cascade on profile delete.
- `posts.schemas.AuthorMini` — reused for `other_participant` and `sender` on the wire.
- `core.pagination.Page` — paged-response wrapper.
- `core.security.require_user` — every endpoint is authenticated.

## Conventions / gotchas

- **Unordered-pair semantics.** The unique pair index uses `(least, greatest)` so `(A,B)` and `(B,A)` collide. The service additionally sorts UUIDs deterministically before insert so the row layout is predictable for debugging.
- **`get_or_create` is idempotent.** Clicking "Message" twice on the same profile resolves to the same conversation. A race between two concurrent `POST /conversations` from opposite sides is caught by the unique index (the loser's `IntegrityError` is swallowed and the existing row is returned).
- **Mark-on-read is a side effect of `list_messages`.** The recipient's first GET on a thread flips every unread row from the OTHER party. There is intentionally no explicit `POST /messages/{id}/read` endpoint — the page open IS the ack.
- **`last_message_at` is denormalized.** The service bumps it on every insert inside the same transaction. The conversations-list endpoint relies on it for sort order; do NOT remove without adding the equivalent `MAX(messages.created_at)` subquery.
- **404 on non-participant, not 403.** Leaking "this conversation exists but you're not in it" is information disclosure. The router returns 404 for both "doesn't exist" and "exists but you're not a participant".
- **No notification on DM in v1.** The `<MessagesBell>` is its own indicator — adding a `dm` notification kind would double-fire the alert. Future v2 can introduce `dm` in `public.notification_kind`.
- **Self-DM blocked at three layers.** Pydantic doesn't (the validator would have to cross-reference the bearer), the service returns 400, and the DB CHECK is the defense-in-depth.
- **Body length cap mirrored in three places.** `MESSAGE_BODY_MAX_LEN = 4000` in `schemas.py`, `char_length(body) between 1 and 4000` in the migration, and the frontend textarea `maxLength`. Keep them in sync.
- Rate limits (slowapi decorators present, currently disabled at the limiter level — see `main.py`): list conv `60/min`, unread-count `120/min` (polled), create conv `30/min`, list msgs `120/min` (polled — thread auto-refresh), send msg `60/min`.

## Hand-off

- **Phase 2 polish — Supabase Realtime.** Both polling surfaces (`<MessagesBell>` @ 30s, thread auto-refresh @ 5s) should be swapped to channel subscriptions on `public.messages` filtered by `conversation_id` (for the thread) and on `recipient_id` (for the bell). The schema is shaped for it — `read_at` flips trigger a row UPDATE that propagates over the channel.
- **Phase 2 — typing indicators.** Use Realtime Presence keyed by `conversation_id`; no schema change required.
- **Phase 2 — attachments.** Mirror `post_attachments` shape — separate `message_attachments` table with `message_id` FK + Supabase Storage URL. Bucket policies live next to the existing `avatars` / `post-attachments` ones.
- **Phase 2 — `dm` notification kind.** Add `'dm'` to `public.notification_kind`, then fire from `messages.service.create_message` on the recipient (deduped by 30s window so a burst doesn't spam). The bell-vs-bell question becomes: bell = "needs your attention", messages bell = "you have a new chat" — keep both.
- **Phase 2 — group chats.** Schema would shift to a `conversation_participants (conversation_id, user_id)` link table replacing the two `participant_x` columns; the unique-pair index goes away. Non-trivial migration but the API surface (`ConversationOut`, etc.) can absorb it if `other_participant` becomes `participants: AuthorMini[]`.
