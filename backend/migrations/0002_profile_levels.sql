-- ============================================================================
-- Pedagog'IA — profile.levels (multi-select, mirrors profile.subjects)
-- ============================================================================
-- HOW TO RUN:
--   1. Open Supabase → SQL Editor → New query
--   2. Paste this entire file
--   3. Run.  It is idempotent — safe to re-run.
--
-- WHY:
--   The feed filters posts by `level`, but until now a teacher could not
--   declare which levels they teach. Owner confirmed (2026-05-15) that a
--   teacher can teach multiple levels (e.g. CP + CE1), so we mirror the
--   existing `subjects text[]` pattern.
-- ============================================================================

alter table public.profiles
  add column if not exists levels text[] not null default '{}';

create index if not exists profiles_levels_gin
  on public.profiles using gin (levels);

-- RLS policies on public.profiles already cover this column
-- (read-all + write-own) — no policy changes required.

-- ===========================================================================
-- Done.
-- Verify with:
--   select column_name, data_type
--     from information_schema.columns
--    where table_schema = 'public' and table_name = 'profiles';
-- Expect a row: levels | ARRAY
-- ===========================================================================
