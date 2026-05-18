-- ============================================================================
-- Pedagog'IA — follows (social graph) — Phase 1.5.E
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select tablename, rowsecurity from pg_tables
--         where schemaname='public' and tablename='follows';   -- t
--       select count(*) from public.follows;                   -- 0 (initially)
--       select indexname from pg_indexes
--         where schemaname='public' and tablename='follows';
--         -- follows_pkey, follows_follower_idx, follows_followee_idx
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 1.5.E ships the social graph: a teacher can follow another teacher,
--   read who they follow / who follows them, and (via posts.scope=contacts)
--   scope their feed to people they've explicitly opted into.
--
--   The relation is directional (X follows Y is independent of Y follows X)
--   and immutable: re-following after an unfollow inserts a fresh row with a
--   new `created_at`. There is no UPDATE path — toggling means DELETE + INSERT.
--
--   Composite PK `(follower_id, followee_id)` guarantees a single row per
--   directed pair, so `INSERT … ON CONFLICT DO NOTHING` is the idempotent
--   "make sure I follow them" primitive.
-- ============================================================================


-- ===========================================================================
-- 1. Table
--    - Composite primary key — one row per directed pair.
--    - CHECK forbids self-follow at the DB level (defense in depth; the API
--      service layer also returns 400 before reaching the DB).
--    - Both FKs cascade on delete: when a profile is removed, every follow
--      edge touching them disappears too. Mirrors how `posts` / `likes` cascade.
-- ===========================================================================
create table if not exists public.follows (
  follower_id  uuid not null references public.profiles(id) on delete cascade,
  followee_id  uuid not null references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint follows_no_self check (follower_id <> followee_id)
);


-- ===========================================================================
-- 2. Indexes — both directions queried often (forward feed scoping; backward
--    "who follows me" surface). The composite PK already serves the forward
--    lookup, but the explicit "created_at desc" indexes power the paginated
--    list endpoints (newest follow first), which the PK can't.
-- ===========================================================================
create index if not exists follows_follower_idx
  on public.follows (follower_id, created_at desc);

create index if not exists follows_followee_idx
  on public.follows (followee_id, created_at desc);


-- ===========================================================================
-- 3. Row Level Security
--    - Public read: the follow graph is openly visible (FB/Twitter posture).
--      Surfacing "who follows whom" lets users discover via second-order
--      connections (a colleague's followers) and avoids the cost of a private
--      graph (mostly a moderation headache; no win for v1).
--    - Insert/Delete: only the follower themselves (auth.uid() = follower_id).
--      Nobody can be enrolled into following someone they didn't choose.
--    - No UPDATE path — the row is immutable. To "refollow" you DELETE + INSERT.
-- ===========================================================================
alter table public.follows enable row level security;

drop policy if exists "follows: read all"    on public.follows;
drop policy if exists "follows: insert own"  on public.follows;
drop policy if exists "follows: delete own"  on public.follows;

create policy "follows: read all"    on public.follows
  for select using (true);

create policy "follows: insert own"  on public.follows
  for insert with check (auth.uid() = follower_id);

create policy "follows: delete own"  on public.follows
  for delete using (auth.uid() = follower_id);


-- ===========================================================================
-- 4. Grants — PostgREST needs explicit grants on top of RLS.
-- ===========================================================================
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;


-- ===========================================================================
-- Done.
-- ===========================================================================
