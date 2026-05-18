-- ============================================================================
-- Pedagog'IA — in-app notifications (Phase 1.5.F)
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select tablename, rowsecurity from pg_tables
--         where schemaname='public' and tablename='notifications';   -- t
--       select count(*) from public.notifications;                   -- 0 (initially)
--       select indexname from pg_indexes
--         where schemaname='public' and tablename='notifications';
--         -- notifications_pkey, notifications_recipient_idx,
--         -- notifications_recipient_unread_idx
--       select unnest(enum_range(null::public.notification_kind));
--         -- like, comment, follow
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 1.5.F surfaces "what happened while I was away" — the second-
--   strongest pull back to the app after the feed itself. Notifications are
--   rendered as sentences in French (CLAUDE.md §1 — "Khadija a aimé ta
--   publication.", NOT badge counters); the table only stores the structured
--   shape and the renderer composes copy on read.
--
--   Each row is a (recipient, actor, kind) tuple with an optional `post_id`
--   (set for `like` and `comment`) and an optional `comment_id` (set only
--   for `comment`). `read_at` flips to a timestamp when the recipient
--   acknowledges; null = unread.
--
--   Inserts come from the FastAPI service layer (likes / comments / follows)
--   on behalf of the actor, so the actor's bearer token covers RLS — there is
--   no service-role bypass in this module. Dedup of rapid like-toggle / kind-
--   switch storms happens in the service layer (24h window), not in DB.
-- ============================================================================


-- ===========================================================================
-- 1. Enum type — same idempotent do-block pattern used by
--    `0006_like_reactions.sql` (Postgres < 15 has no `create type if not
--    exists`).
-- ===========================================================================
do $$
begin
  create type public.notification_kind as enum (
    'like', 'comment', 'follow'
  );
exception
  when duplicate_object then null;
end
$$;


-- ===========================================================================
-- 2. Table
--    - `recipient_id` / `actor_id` both cascade on profile delete — orphaned
--      notifications never survive a profile teardown.
--    - `post_id` / `comment_id` cascade too: deleting the underlying post or
--      comment also drops the notification (no dead links in the dropdown).
--    - `post_id` is nullable because `follow` notifications have no post.
--    - `comment_id` is nullable because only `comment` notifications populate
--      it; `like` and `follow` leave it null.
--    - `read_at` null = unread, timestamp = read. Single column = single
--      query for the unread count (`where read_at is null`).
-- ===========================================================================
create table if not exists public.notifications (
  id            uuid primary key default uuid_generate_v4(),
  recipient_id  uuid not null references public.profiles(id) on delete cascade,
  actor_id      uuid not null references public.profiles(id) on delete cascade,
  kind          public.notification_kind not null,
  post_id       uuid references public.posts(id) on delete cascade,
  comment_id    uuid references public.comments(id) on delete cascade,
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);


-- ===========================================================================
-- 3. Indexes
--    - `notifications_recipient_idx` (recipient_id, created_at desc) powers
--      the paginated "my notifications" list (newest first).
--    - `notifications_recipient_unread_idx` is a partial index on the
--      `read_at is null` predicate — the bell's unread-count query reads only
--      these rows, so the partial keeps the index tiny and hot.
-- ===========================================================================
create index if not exists notifications_recipient_idx
  on public.notifications (recipient_id, created_at desc);

create index if not exists notifications_recipient_unread_idx
  on public.notifications (recipient_id)
  where read_at is null;


-- ===========================================================================
-- 4. Row Level Security
--    - SELECT: recipient only. Notifications are private to the person who
--      received them; nobody (not even the actor) reads someone else's bell.
--    - UPDATE: recipient only. This is the "mark as read" path — we don't
--      restrict the column set in RLS (Postgres RLS doesn't gate per-column);
--      the service layer only ever sets `read_at`, and the schema makes
--      mutating other fields useless (the table is otherwise immutable from
--      the user's POV).
--    - INSERT: authenticated callers whose `auth.uid() = actor_id`. The
--      FastAPI services (likes / comments / follows) insert on behalf of the
--      actor — the bearer token gives `auth.uid()` and the check passes. No
--      service-role write path needed for v1.
--    - DELETE: no policy. Users can't delete their own notifications in v1
--      (no "clear" affordance ships); admin pruning happens out-of-band.
-- ===========================================================================
alter table public.notifications enable row level security;

drop policy if exists "notifications: read own"    on public.notifications;
drop policy if exists "notifications: update own"  on public.notifications;
drop policy if exists "notifications: insert own"  on public.notifications;

create policy "notifications: read own"    on public.notifications
  for select using (auth.uid() = recipient_id);

create policy "notifications: update own"  on public.notifications
  for update using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

create policy "notifications: insert own"  on public.notifications
  for insert with check (auth.uid() = actor_id);


-- ===========================================================================
-- 5. Grants — PostgREST needs explicit grants on top of RLS.
--    - SELECT + UPDATE for `authenticated` — own rows only via RLS.
--    - INSERT for `authenticated` — actor-bound via RLS.
--    - No grants for `anon` (notifications are not a public surface).
-- ===========================================================================
grant select, insert, update on public.notifications to authenticated;


-- ===========================================================================
-- Done.
-- ===========================================================================
