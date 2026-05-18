-- ============================================================================
-- Pedagog'IA — Smart Prep AI credits + generation log — Phase 2.A
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select column_name, data_type, column_default
--         from information_schema.columns
--         where table_schema='public' and table_name='profiles'
--           and column_name='ai_credits_remaining';
--         -- ai_credits_remaining | smallint | 5
--
--       select tablename, rowsecurity from pg_tables
--         where schemaname='public' and tablename='ai_generations';  -- t
--
--       select policyname, cmd from pg_policies
--         where schemaname='public' and tablename='ai_generations';
--         -- ai_generations: read own / insert own
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 2.A ships Smart Prep — the first AI feature E2E. Each teacher gets
--   five free generations before the paywall (`Premium bientôt`). The
--   `ai_credits_remaining` column on `profiles` is the source of truth for
--   that quota; `ai_generations` is an analytics-only log of every successful
--   call (used later to tune prompts, cost, and model choice — no user-facing
--   surface in v1).
--
--   Credit decrement happens server-side inside `ai.service.generate`, inside
--   a single transaction with the row INSERT into `ai_generations`. On
--   provider failure the credit is refunded (incremented back) — see
--   `backend/app/modules/ai/service.py` for the exact shape.
-- ============================================================================


-- ===========================================================================
-- 1. Add the credits column to profiles.
--    - smallint (0..255) is way more than we need — 5 is the v1 default and
--      premium-tier ceilings are unlikely to exceed a few hundred per cycle.
--    - NOT NULL with default 5 so every existing teacher (created before this
--      migration) instantly has the v1 freebie allowance without a backfill.
-- ===========================================================================
alter table public.profiles
  add column if not exists ai_credits_remaining smallint not null default 5;


-- ===========================================================================
-- 2. ai_generations — analytics log.
--    - One row per successful generation (the service writes on success only
--      so failed calls don't pollute the log).
--    - `model` + `latency_ms` are denormalised here so we can tune later
--      without joining anything.
--    - `output_title` / `output_body` are stored so a teacher can rehydrate a
--      past generation in a future "Mes générations" surface (NOT shipped in
--      v1 — column reserved).
--    - `id` uses uuid_generate_v4() — the extension is enabled by migration
--      0001_init.sql; we don't re-enable it here.
-- ===========================================================================
create table if not exists public.ai_generations (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  subject             text not null,
  level               text not null,
  chapitre            text not null,
  format              text not null,
  additional_context  text,
  output_title        text,
  output_body         text,
  model               text,
  latency_ms          int,
  created_at          timestamptz not null default now()
);


-- ===========================================================================
-- 3. Index — newest generations per user (future "Mes générations" surface
--    + per-user analytics dashboards).
-- ===========================================================================
create index if not exists ai_generations_user_idx
  on public.ai_generations (user_id, created_at desc);


-- ===========================================================================
-- 4. Row Level Security
--    - SELECT: only own rows. Generations are private — never expose another
--      teacher's prompt history.
--    - INSERT: only as self (`auth.uid() = user_id`). The service uses a
--      Supabase-issued JWT (via the backend's pooled connection), so RLS
--      gates anonymous inserts cleanly.
--    - No UPDATE / DELETE policies — the log is append-only by design.
-- ===========================================================================
alter table public.ai_generations enable row level security;

drop policy if exists "ai_generations: read own"   on public.ai_generations;
drop policy if exists "ai_generations: insert own" on public.ai_generations;

create policy "ai_generations: read own"   on public.ai_generations
  for select using (auth.uid() = user_id);

create policy "ai_generations: insert own" on public.ai_generations
  for insert with check (auth.uid() = user_id);


-- ===========================================================================
-- 5. Grants — PostgREST needs explicit grants on top of RLS.
--    - SELECT / INSERT for `authenticated` — own rows only via RLS.
--    - No grants for `anon` (analytics log is not a public surface).
-- ===========================================================================
grant select, insert on public.ai_generations to authenticated;


-- ===========================================================================
-- Done.
-- ===========================================================================
