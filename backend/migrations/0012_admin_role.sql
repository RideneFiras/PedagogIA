-- ============================================================================
-- Pedagog'IA — Admin role + credit-grant audit log — Phase 2.C
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select column_name, data_type, column_default
--         from information_schema.columns
--         where table_schema='public' and table_name='profiles'
--           and column_name='is_admin';
--         -- is_admin | boolean | false
--
--       select tablename, rowsecurity from pg_tables
--         where schemaname='public' and tablename='admin_credit_grants';  -- t
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 2.C ships the admin panel — a view-only dashboard plus a single
--   write surface (top-up AI credits). Owner-confirmed decisions:
--     - Admin identity is a boolean column on `profiles` (NOT a separate
--       roles table). One bit, one query.
--     - SELECT visibility of `is_admin` is intentionally public — no RLS
--       change is needed (the existing read-all policy on profiles stays).
--       The frontend reads it to conditionally render the "Administration"
--       sidebar item; the backend never trusts the wire field for gating
--       (the FastAPI `require_admin` dep re-reads from DB every call).
--     - The audit table is forward-looking: v1 only writes to it. v1.1 will
--       surface a "Historique des crédits ajoutés" view.
--
--   Grant admin to a user (owner-action, run manually in Supabase SQL editor):
--     update public.profiles set is_admin = true where id = '<profile-uuid>';
-- ============================================================================


-- ===========================================================================
-- 1. Add the is_admin flag to profiles.
--    - boolean NOT NULL DEFAULT false so every existing teacher (created
--      before this migration) defaults to non-admin without a backfill.
--    - No RLS change for SELECT — the existing public-read policy already
--      exposes profile rows (including this new column). Admin gating is
--      enforced in the FastAPI router via `require_admin` (see
--      `backend/app/core/admin.py`), NOT via RLS. Rationale: RLS would
--      have to whitelist every admin-only table individually, whereas
--      route-level gating in one place is far easier to reason about and
--      matches how the rest of the API gates write paths today.
--    - The only path to flipping is_admin to true is direct DB write
--      (or, later, a v1.1 /admin/users/{id}/role endpoint behind
--      require_admin). The PATCH /profiles/me schema EXCLUDES this field
--      so a teacher cannot elevate themselves via the public API.
-- ===========================================================================
alter table public.profiles
  add column if not exists is_admin boolean not null default false;


-- ===========================================================================
-- 2. admin_credit_grants — append-only audit log.
--    - One row per successful credit top-up (admin → target user, amount).
--    - `granted_by` references the admin profile, `target_user_id` the
--      recipient. Both ON DELETE SET NULL so a future user-deletion doesn't
--      cascade-purge the audit trail (we keep the row, lose the link).
--    - No UPDATE / DELETE policies — append-only by design.
--    - `id` uses uuid_generate_v4(); the extension is enabled by 0001_init.sql.
-- ===========================================================================
create table if not exists public.admin_credit_grants (
  id              uuid primary key default uuid_generate_v4(),
  target_user_id  uuid references public.profiles(id) on delete set null,
  granted_by      uuid references public.profiles(id) on delete set null,
  amount          smallint not null check (amount > 0 and amount <= 100),
  created_at      timestamptz not null default now()
);


-- ===========================================================================
-- 3. Indexes — newest grants per target, and per granter (admin activity).
-- ===========================================================================
create index if not exists admin_credit_grants_target_idx
  on public.admin_credit_grants (target_user_id, created_at desc);

create index if not exists admin_credit_grants_granter_idx
  on public.admin_credit_grants (granted_by, created_at desc);


-- ===========================================================================
-- 4. Row Level Security on the audit log.
--    - SELECT:
--      - The target user can read their own grants (defensive — lets a
--        teacher audit credits added to their account).
--      - Admins (is_admin = true on the caller's profile) can read all rows.
--    - INSERT:
--      - Only the backend service (via the FastAPI admin router which has
--        already gated on `require_admin`) writes here. We still wire an
--        RLS policy that allows an admin to insert grants targeted at any
--        profile — defense in depth.
--    - No UPDATE / DELETE policies — append-only.
-- ===========================================================================
alter table public.admin_credit_grants enable row level security;

drop policy if exists "admin_credit_grants: read own as target"    on public.admin_credit_grants;
drop policy if exists "admin_credit_grants: read all as admin"     on public.admin_credit_grants;
drop policy if exists "admin_credit_grants: insert as admin"       on public.admin_credit_grants;

create policy "admin_credit_grants: read own as target"
  on public.admin_credit_grants
  for select
  using (auth.uid() = target_user_id);

create policy "admin_credit_grants: read all as admin"
  on public.admin_credit_grants
  for select
  using (
    exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.is_admin = true
    )
  );

create policy "admin_credit_grants: insert as admin"
  on public.admin_credit_grants
  for insert
  with check (
    exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.is_admin = true
    )
  );


-- ===========================================================================
-- 5. Grants — PostgREST needs explicit grants on top of RLS.
--    - SELECT / INSERT for `authenticated` — RLS policies decide which rows.
--    - No grants for `anon` (audit log is never a public surface).
-- ===========================================================================
grant select, insert on public.admin_credit_grants to authenticated;


-- ===========================================================================
-- Done.
-- ===========================================================================
