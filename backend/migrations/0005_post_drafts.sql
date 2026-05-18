-- ============================================================================
-- Pedagog'IA — post drafts (private, author-only) on public.posts
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select count(*) from public.posts where is_draft = true;   -- 0
--       select column_name from information_schema.columns
--         where table_schema='public' and table_name='posts'
--           and column_name in ('is_draft','published_at');        -- 2 rows
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 1.5.J ships drafts. A post can now exist in a "private to author"
--   state and be published later. Drafts must NEVER leak through the public
--   feed, so the SELECT policy on public.posts now gates drafts to author-only
--   reads (defense-in-depth alongside the explicit `is_draft = false` filter
--   in `repository.list_feed`).
--
--   `published_at` is added to capture the first-publish moment separately
--   from `updated_at` (which bumps on every PATCH). Nullable: existing rows
--   stay null and the application reads `published_at ?? created_at`.
-- ============================================================================


-- ===========================================================================
-- 1. Columns
-- ===========================================================================
alter table public.posts
  add column if not exists is_draft     boolean     not null default false;

alter table public.posts
  add column if not exists published_at timestamptz default null;


-- Partial index so the "list my drafts" path scans only draft rows.
create index if not exists posts_is_draft_idx
  on public.posts (is_draft, author_id, created_at desc)
  where is_draft = true;


-- ===========================================================================
-- 2. RLS — replace the open SELECT policy with a draft-aware one.
--
--    Public posts stay world-readable. Drafts are only visible to the author.
--    Existing INSERT/UPDATE/DELETE policies (auth.uid() = author_id) already
--    cover draft writes correctly — no change there.
-- ===========================================================================
drop policy if exists "posts: read all"          on public.posts;
drop policy if exists "posts: read non-drafts"   on public.posts;

create policy "posts: read non-drafts" on public.posts
  for select
  using ( is_draft = false or auth.uid() = author_id );


-- ===========================================================================
-- Done.
-- Verify with:
--   select policyname, cmd, qual
--     from pg_policies
--    where schemaname = 'public' and tablename = 'posts';
-- ===========================================================================
