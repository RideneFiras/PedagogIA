-- ============================================================================
-- Pedagog'IA — avatars bucket + Supabase Storage RLS policies
-- ============================================================================
-- HOW TO RUN:
--   Option A (recommended) — via Supabase MCP from Claude Code:
--     Already applied by claude — verify with:
--       select * from storage.buckets where id = 'avatars';
--
--   Option B — manual via Supabase dashboard SQL editor:
--     SQL Editor → New query → paste this whole file → Run.
--     Idempotent — safe to re-run. Creates the bucket AND the policies.
--
-- WHY:
--   Phase 1.5.B ships direct-to-Supabase avatar upload from
--   <AvatarUpload> (frontend/components/ui/AvatarUpload.tsx).
--   Files land at `{auth.uid()}/avatar.{ext}` inside the `avatars` bucket
--   so each user owns exactly one folder. Policies below enforce that
--   ownership while letting any visitor (logged-in or anonymous) READ the
--   image — required so post cards / profile pages can render avatars
--   without a signed-URL round trip.
-- ============================================================================

-- 1. Bucket. Public READ is allowed (so <Image> can render avatars without
-- signed URLs). Writes are still gated by the RLS policies below.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,                                  -- 5 MB cap
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do nothing;

-- 2. Read = public. Anyone can fetch any avatar (this is what "public bucket"
-- promises; we restate it as an explicit policy so it survives a future
-- bucket-flip).
drop policy if exists "Public can read avatars"
  on storage.objects;
create policy "Public can read avatars"
  on storage.objects
  for select
  using ( bucket_id = 'avatars' );

-- Write (INSERT) = own folder only. The first path segment must equal the
-- caller's auth.uid(), i.e. uploads at `<my-uuid>/avatar.jpg` only.
drop policy if exists "Users can upload to their own avatar folder"
  on storage.objects;
create policy "Users can upload to their own avatar folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Update (overwrite via upsert) = own folder only.
drop policy if exists "Users can update their own avatar"
  on storage.objects;
create policy "Users can update their own avatar"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Delete = own folder only. Not surfaced in the UI yet (Phase 1.5.B is
-- upload-only; deletion / cropping is a later polish chunk) but we ship the
-- policy so the affordance is unblocked when added.
drop policy if exists "Users can delete their own avatar"
  on storage.objects;
create policy "Users can delete their own avatar"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- Verify with:
--   select policyname, cmd
--     from pg_policies
--    where schemaname = 'storage' and tablename = 'objects'
--      and policyname ilike '%avatar%';
-- Expect 4 rows: SELECT (public read), INSERT, UPDATE, DELETE.
-- ============================================================================
