-- ============================================================================
-- Pedagog'IA — post attachments table + post-attachments storage bucket
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     mcp__supabase__apply_migration with this whole file as `query`.
--     Verify with:
--       select count(*) from public.post_attachments;
--       select * from storage.buckets where id = 'post-attachments';
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run.
--
-- WHY:
--   Phase 1.5.G ships image attachments on posts. The shape mirrors the
--   `avatars` bucket pattern (see 0003): a public bucket, direct-to-Supabase
--   upload from <ImageUpload> (frontend/components/ui/ImageUpload.tsx), and
--   RLS policies that gate writes to the caller's own `{auth.uid()}/...` path.
--   Each post owns its own folder (`{user_id}/{post_id}/{n}.{ext}`) so cleanup
--   on post-delete is mechanical.
-- ============================================================================


-- ===========================================================================
-- 1. post_attachments table
-- ===========================================================================
create table if not exists public.post_attachments (
  id          uuid primary key default uuid_generate_v4(),
  post_id     uuid not null references public.posts(id) on delete cascade,
  url         text not null check (char_length(url) <= 500),
  position    smallint not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists post_attachments_post_idx
  on public.post_attachments (post_id, position);


-- ===========================================================================
-- 2. Row Level Security on post_attachments
--    Pattern: public read (mirrors posts), write gated on post ownership.
-- ===========================================================================
alter table public.post_attachments enable row level security;

drop policy if exists "post_attachments: read all"    on public.post_attachments;
drop policy if exists "post_attachments: insert own" on public.post_attachments;
drop policy if exists "post_attachments: update own" on public.post_attachments;
drop policy if exists "post_attachments: delete own" on public.post_attachments;

create policy "post_attachments: read all" on public.post_attachments
  for select using (true);

create policy "post_attachments: insert own" on public.post_attachments
  for insert with check (
    exists (
      select 1 from public.posts p
      where p.id = post_attachments.post_id
        and p.author_id = auth.uid()
    )
  );

create policy "post_attachments: update own" on public.post_attachments
  for update using (
    exists (
      select 1 from public.posts p
      where p.id = post_attachments.post_id
        and p.author_id = auth.uid()
    )
  );

create policy "post_attachments: delete own" on public.post_attachments
  for delete using (
    exists (
      select 1 from public.posts p
      where p.id = post_attachments.post_id
        and p.author_id = auth.uid()
    )
  );


-- ===========================================================================
-- 3. Grants
-- ===========================================================================
grant select on public.post_attachments to anon, authenticated;
grant insert, update, delete on public.post_attachments to authenticated;


-- ===========================================================================
-- 4. Supabase Storage bucket: post-attachments (public, 5MB cap)
--    Mirrors the `avatars` bucket pattern (see 0003_avatar_storage_policies).
-- ===========================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-attachments',
  'post-attachments',
  true,
  5242880,                                  -- 5 MB cap
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do nothing;


-- ===========================================================================
-- 5. Storage policies on post-attachments bucket
--    Path convention: `{auth.uid()}/{post_id}/{n}.{ext}` — first folder
--    segment is the owner's uid, so we reuse the same ownership check as
--    `avatars`. Writes happen BEFORE the post row exists (composer uploads,
--    then submits), so we cannot tie storage writes to public.posts rows.
-- ===========================================================================

drop policy if exists "Public can read post attachments" on storage.objects;
create policy "Public can read post attachments"
  on storage.objects
  for select
  using ( bucket_id = 'post-attachments' );

drop policy if exists "Users can upload to their own post-attachments folder"
  on storage.objects;
create policy "Users can upload to their own post-attachments folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'post-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can update their own post attachments"
  on storage.objects;
create policy "Users can update their own post attachments"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'post-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'post-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can delete their own post attachments"
  on storage.objects;
create policy "Users can delete their own post attachments"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'post-attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- Verify with:
--   select policyname, cmd
--     from pg_policies
--    where schemaname = 'public' and tablename = 'post_attachments';
--   select policyname, cmd
--     from pg_policies
--    where schemaname = 'storage' and tablename = 'objects'
--      and policyname ilike '%post attachments%' or policyname ilike '%post-attachments%';
-- ============================================================================
