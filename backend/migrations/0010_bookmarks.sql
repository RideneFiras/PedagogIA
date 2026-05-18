-- ============================================================================
-- Pedagog'IA — bookmarks ("Mes ressources") — Phase 1.5.H
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select tablename, rowsecurity from pg_tables
--         where schemaname='public' and tablename='bookmarks';   -- t
--       select count(*) from public.bookmarks;                   -- 0 (initially)
--       select indexname from pg_indexes
--         where schemaname='public' and tablename='bookmarks';
--         -- bookmarks_pkey, bookmarks_user_idx
--       select policyname, cmd from pg_policies
--         where schemaname='public' and tablename='bookmarks';
--         -- bookmarks: read own / insert own / delete own
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 1.5.H ships bookmarks. A teacher can mark any public post as
--   "garder pour plus tard" and revisit the set from their own profile under
--   the "Mes ressources" tab. Bookmarks are private — only the bookmarker
--   sees their own set, mirroring Facebook's silent "Save" behaviour (the
--   author is NOT notified). The data is structurally a (user, post) pair
--   plus a `created_at` for newest-first ordering.
--
--   The relation is point-in-time and immutable: re-bookmarking after an
--   unbookmark inserts a fresh row with a new `created_at`. There is no
--   UPDATE path — toggling means DELETE + INSERT. Composite PK guarantees
--   one row per pair so `INSERT … ON CONFLICT DO NOTHING` is the idempotent
--   "make sure I have this saved" primitive.
-- ============================================================================


-- ===========================================================================
-- 1. Table
--    - Composite primary key — one row per (user, post) pair.
--    - Both FKs cascade on delete: when a profile or post is removed, every
--      bookmark touching it disappears too. No dangling rows.
-- ===========================================================================
create table if not exists public.bookmarks (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  post_id     uuid not null references public.posts(id)    on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, post_id)
);


-- ===========================================================================
-- 2. Indexes — the composite PK already serves the (user_id, post_id) lookup
--    for the toggle path. The explicit `(user_id, created_at desc)` index
--    powers the paginated "list my bookmarks" endpoint (newest bookmarked
--    first), which the PK can't order without a sort.
-- ===========================================================================
create index if not exists bookmarks_user_idx
  on public.bookmarks (user_id, created_at desc);


-- ===========================================================================
-- 3. Row Level Security
--    - SELECT: only own rows (`user_id = auth.uid()`). Bookmarks are PRIVATE
--      to the bookmarker — nobody else (not even the post author) can see who
--      saved their post. This is the explicit "silent save" posture from
--      NEXT_STEPS §1.5.H.
--    - INSERT: only as self (`auth.uid() = user_id`). The RLS on `posts`
--      already hides drafts that aren't the author's, so an insert against a
--      bookmark-able post_id implicitly only succeeds for posts the user can
--      SEE — draft visibility is enforced by the posts policy, not duplicated
--      here. Defense in depth at the API layer filters drafts on the list path.
--    - DELETE: only own rows.
--    - No UPDATE — the row is immutable. To "rebookmark" you DELETE + INSERT.
-- ===========================================================================
alter table public.bookmarks enable row level security;

drop policy if exists "bookmarks: read own"    on public.bookmarks;
drop policy if exists "bookmarks: insert own"  on public.bookmarks;
drop policy if exists "bookmarks: delete own"  on public.bookmarks;

create policy "bookmarks: read own"    on public.bookmarks
  for select using (auth.uid() = user_id);

create policy "bookmarks: insert own"  on public.bookmarks
  for insert with check (auth.uid() = user_id);

create policy "bookmarks: delete own"  on public.bookmarks
  for delete using (auth.uid() = user_id);


-- ===========================================================================
-- 4. Grants — PostgREST needs explicit grants on top of RLS.
--    - SELECT / INSERT / DELETE for `authenticated` — own rows only via RLS.
--    - No grants for `anon` (bookmarks are not a public surface).
-- ===========================================================================
grant select, insert, delete on public.bookmarks to authenticated;


-- ===========================================================================
-- Done.
-- ===========================================================================
