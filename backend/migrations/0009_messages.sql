-- ============================================================================
-- Pedagog'IA — direct messages (1-to-1 conversations) — Phase 1.5.I
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select tablename, rowsecurity from pg_tables
--         where schemaname='public' and tablename in ('conversations','messages');
--         -- t, t
--       select count(*) from public.conversations;   -- 0 (initially)
--       select count(*) from public.messages;        -- 0 (initially)
--       select indexname from pg_indexes
--         where schemaname='public' and tablename in ('conversations','messages');
--         -- conversations_pkey, conversations_pair_uq,
--         -- messages_pkey, messages_conversation_idx, messages_unread_idx
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 1.5.I ships Messenger-style 1-to-1 DMs between teachers. The schema
--   is intentionally minimal:
--     - `conversations`  — one row per UNORDERED pair of participants. The
--       `(least(a,b), greatest(a,b))` unique index dedupes pairs so opening a
--       chat from either side hits the same row regardless of who started it.
--     - `messages`       — one row per sent message. `read_at` flips to a
--       timestamp when the OTHER party fetches the thread (we mark-on-read as
--       a side-effect of `GET /conversations/{id}/messages`, common pattern).
--   `conversations.last_message_at` is denormalized (bumped by the service on
--   every insert) so the conversations-list endpoint sorts cheaply without a
--   subquery against `messages`.
--
--   No notifications kind for DM in v1 — the `<MessagesBell>` is its own
--   indicator and adding a `dm` notification kind would double-fire the alert.
--   The schema doesn't preclude it; a future v2 can add it.
--
--   Group chats / attachments / reactions / typing indicators / deletion are
--   all deferred — see frontend/features/messages/README.md for the v2 list.
-- ============================================================================


-- ===========================================================================
-- 1. `conversations` — one row per unordered pair.
--    - Two participant FKs cascade on profile delete (no dangling threads).
--    - `check (participant_a <> participant_b)` blocks self-DM at the DB level.
--    - `last_message_at` is bumped by the service on every message insert; it
--      lets the conversations-list query order without joining `messages`.
-- ===========================================================================
create table if not exists public.conversations (
  id               uuid primary key default uuid_generate_v4(),
  participant_a    uuid not null references public.profiles(id) on delete cascade,
  participant_b    uuid not null references public.profiles(id) on delete cascade,
  last_message_at  timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  constraint conversations_no_self check (participant_a <> participant_b)
);


-- ===========================================================================
-- 2. Unique-pair constraint.
--    Postgres can't enforce "unique set of two columns regardless of order"
--    with a plain UNIQUE — `(a,b)` and `(b,a)` look distinct to it. We
--    normalize with a functional unique index on `(least, greatest)`, which
--    guarantees one row per unordered pair. The service still calls
--    `get_or_create` rather than relying on `ON CONFLICT`, but the index is
--    the defense-in-depth that catches a race between two concurrent
--    `POST /conversations` requests from opposite sides.
-- ===========================================================================
create unique index if not exists conversations_pair_uq
  on public.conversations (least(participant_a, participant_b), greatest(participant_a, participant_b));


-- ===========================================================================
-- 3. `messages` — one row per sent message.
--    - `sender_id` cascades on profile delete (the row dies with the author).
--    - `body` length-bounded at the DB level (1..4000 chars). Pydantic mirrors
--      this on the API edge so a hostile client gets a 422 well before the DB.
--    - `read_at` is null while unread; set to a timestamp when the recipient
--      opens the thread. Mark-on-read happens in the service as a side-effect
--      of `list_messages` — the recipient's first GET flips every unread row
--      from THIS conversation that wasn't sent by them.
-- ===========================================================================
create table if not exists public.messages (
  id               uuid primary key default uuid_generate_v4(),
  conversation_id  uuid not null references public.conversations(id) on delete cascade,
  sender_id        uuid not null references public.profiles(id) on delete cascade,
  body             text not null check (char_length(body) between 1 and 4000),
  read_at          timestamptz,
  created_at       timestamptz not null default now()
);


-- ===========================================================================
-- 4. Indexes
--    - `messages_conversation_idx (conversation_id, created_at desc)` powers
--      the paginated thread view (newest first → reverse-render on the
--      client for the "newest at bottom" Messenger idiom).
--    - `messages_unread_idx` is a PARTIAL index on `read_at IS NULL`, keyed by
--      `(conversation_id, sender_id)` so the unread-count and mark-on-read
--      queries (which both filter "rows in this conversation NOT sent by me
--      that are still unread") hit a tiny, hot index.
-- ===========================================================================
create index if not exists messages_conversation_idx
  on public.messages (conversation_id, created_at desc);

create index if not exists messages_unread_idx
  on public.messages (conversation_id, sender_id)
  where read_at is null;


-- ===========================================================================
-- 5. Row Level Security — `conversations`
--    - SELECT: only participants.
--    - INSERT: caller must be one of the two participants.
--    - UPDATE: only participants (covers the `last_message_at` bump done by
--      the FastAPI service running under the participant's bearer token).
--    - DELETE: no policy in v1 (no user-facing "delete thread" affordance).
-- ===========================================================================
alter table public.conversations enable row level security;

drop policy if exists "conversations: read participants"   on public.conversations;
drop policy if exists "conversations: insert participant" on public.conversations;
drop policy if exists "conversations: update participants" on public.conversations;

create policy "conversations: read participants" on public.conversations
  for select using (
    auth.uid() = participant_a or auth.uid() = participant_b
  );

create policy "conversations: insert participant" on public.conversations
  for insert with check (
    auth.uid() = participant_a or auth.uid() = participant_b
  );

create policy "conversations: update participants" on public.conversations
  for update using (
    auth.uid() = participant_a or auth.uid() = participant_b
  )
  with check (
    auth.uid() = participant_a or auth.uid() = participant_b
  );


-- ===========================================================================
-- 6. Row Level Security — `messages`
--    - SELECT: only when the caller is a participant of the parent
--      conversation. The EXISTS subquery is cheap (PK lookup on `conversations`).
--    - INSERT: caller is `sender_id` AND is a participant of the conversation.
--      The participant check is the important guard — without it, a token
--      holder could write into someone else's thread by guessing a UUID.
--    - UPDATE: only the RECIPIENT (NOT the sender) can flip `read_at`. RLS
--      can't gate per-column, so the schema relies on the service only ever
--      writing `read_at` — but the policy still keeps the sender out of UPDATE
--      entirely so a misbehaving client can't backfill `created_at`.
--    - DELETE: no policy in v1 (no message deletion affordance).
-- ===========================================================================
alter table public.messages enable row level security;

drop policy if exists "messages: read participants"   on public.messages;
drop policy if exists "messages: insert own"          on public.messages;
drop policy if exists "messages: update read by recipient" on public.messages;

create policy "messages: read participants" on public.messages
  for select using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (auth.uid() = c.participant_a or auth.uid() = c.participant_b)
    )
  );

create policy "messages: insert own" on public.messages
  for insert with check (
    auth.uid() = sender_id
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (auth.uid() = c.participant_a or auth.uid() = c.participant_b)
    )
  );

create policy "messages: update read by recipient" on public.messages
  for update using (
    auth.uid() <> sender_id
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (auth.uid() = c.participant_a or auth.uid() = c.participant_b)
    )
  )
  with check (
    auth.uid() <> sender_id
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (auth.uid() = c.participant_a or auth.uid() = c.participant_b)
    )
  );


-- ===========================================================================
-- 7. Grants — PostgREST needs explicit grants on top of RLS.
--    - `conversations`: select/insert/update only (no DELETE in v1).
--    - `messages`:      select/insert/update only (no DELETE in v1).
--    - No `anon` grants — DMs are strictly authenticated.
-- ===========================================================================
grant select, insert, update on public.conversations to authenticated;
grant select, insert, update on public.messages       to authenticated;


-- ===========================================================================
-- Done.
-- ===========================================================================
