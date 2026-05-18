-- ============================================================================
-- Pedagog'IA — reactions beyond "like" on public.likes (Phase 1.5.C)
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select distinct kind from public.likes;            -- 'like' for backfilled rows
--       select pg_typeof(kind) from public.likes limit 1;  -- public.reaction_kind
--       select count(*) from pg_indexes
--         where schemaname='public' and indexname='likes_post_kind_idx';  -- 1
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 1.5.C ships Facebook-style multi-reaction. Each `likes` row now
--   carries a `kind` (like / heart / bravo / inspiring / same / applause).
--   The (post_id, user_id) UNIQUE constraint still holds — a reactor can only
--   express ONE reaction per post, but they can switch which one.
--
--   Default 'like' preserves the legacy semantics: any row inserted without
--   an explicit kind is treated as a plain like, matching the pre-1.5.C wire
--   contract where the body was just an empty POST.
-- ============================================================================


-- ===========================================================================
-- 1. Enum type — `create type if not exists` is not supported pre-Postgres 15.
--    The do-block pattern is idempotent: the create succeeds the first time
--    and is swallowed by the `duplicate_object` handler on every re-run.
-- ===========================================================================
do $$
begin
  create type public.reaction_kind as enum (
    'like', 'heart', 'bravo', 'inspiring', 'same', 'applause'
  );
exception
  when duplicate_object then null;
end
$$;


-- ===========================================================================
-- 2. Column — add with NOT NULL DEFAULT so existing rows backfill to 'like'.
--
--    We KEEP the default after backfill (rather than dropping it) so a client
--    that POSTs `/posts/{id}/like` with no body still gets the legacy
--    behaviour. The Pydantic schema mirrors this default on the request side.
-- ===========================================================================
alter table public.likes
  add column if not exists kind public.reaction_kind not null default 'like';


-- ===========================================================================
-- 3. Index — speeds up the per-post reactions_summary aggregation
--    (`select kind, count(*) ... group by kind where post_id = $1`).
-- ===========================================================================
create index if not exists likes_post_kind_idx
  on public.likes (post_id, kind);


-- ===========================================================================
-- Done.
-- RLS policies on `likes` are unchanged — read-all + insert/delete own still
-- cover the new column (no schema-level distinction by kind).
-- ===========================================================================
