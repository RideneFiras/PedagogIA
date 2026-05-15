-- ============================================================================
-- Pedagog'IA — initial Supabase schema
-- ============================================================================
-- HOW TO RUN:
--   1. Open Supabase → SQL Editor → New query
--   2. Paste this entire file
--   3. Run.  It is idempotent — safe to re-run.
--
-- WHAT IT CREATES:
--   - public.profiles    : one row per authenticated teacher
--   - public.posts       : shared fiches / notes / resources
--   - public.likes       : per-user per-post unique like
--   - public.comments    : threaded discussion under a post
--   - RLS policies on every table (read-public, write-own)
--   - updated_at triggers
--   - helpful indexes
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "uuid-ossp";
create extension if not exists pg_trgm;   -- enables fast ILIKE/autocomplete on `school`


-- ---------------------------------------------------------------------------
-- updated_at trigger helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ===========================================================================
-- profiles
-- ===========================================================================
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null check (char_length(full_name) between 2 and 120),
  school      text check (char_length(school) <= 160),
  region      text check (char_length(region) <= 80),
  subjects    text[] not null default '{}',
  bio         text   check (char_length(bio) <= 2000),
  avatar_url  text   check (char_length(avatar_url) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists profiles_subjects_gin on public.profiles using gin (subjects);
create index if not exists profiles_region_idx   on public.profiles (region);
create index if not exists profiles_school_trgm  on public.profiles using gin (school gin_trgm_ops);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute procedure public.set_updated_at();


-- ===========================================================================
-- posts
-- ===========================================================================
create table if not exists public.posts (
  id          uuid primary key default uuid_generate_v4(),
  author_id   uuid not null references public.profiles(id) on delete cascade,
  title       text not null check (char_length(title) between 3 and 200),
  body        text not null check (char_length(body) between 1 and 20000),
  subject     text check (char_length(subject) <= 80),
  level       text check (char_length(level) <= 40),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists posts_author_idx   on public.posts (author_id);
create index if not exists posts_subject_idx  on public.posts (subject);
create index if not exists posts_level_idx    on public.posts (level);
create index if not exists posts_created_idx  on public.posts (created_at desc);

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
before update on public.posts
for each row execute procedure public.set_updated_at();


-- ===========================================================================
-- likes
-- ===========================================================================
create table if not exists public.likes (
  id         uuid primary key default uuid_generate_v4(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create index if not exists likes_post_idx on public.likes (post_id);
create index if not exists likes_user_idx on public.likes (user_id);


-- ===========================================================================
-- comments
-- ===========================================================================
create table if not exists public.comments (
  id         uuid primary key default uuid_generate_v4(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  author_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists comments_post_idx    on public.comments (post_id);
create index if not exists comments_author_idx  on public.comments (author_id);
create index if not exists comments_created_idx on public.comments (created_at);


-- ===========================================================================
-- Row Level Security
--
-- Pattern: public read on everything, write only your own row.
-- Defence in depth — even if a JWT leaks, the DB rejects writes off-scope.
-- ===========================================================================

alter table public.profiles enable row level security;
alter table public.posts    enable row level security;
alter table public.likes    enable row level security;
alter table public.comments enable row level security;

-- ---- profiles -------------------------------------------------------------
drop policy if exists "profiles: read all"    on public.profiles;
drop policy if exists "profiles: insert own"  on public.profiles;
drop policy if exists "profiles: update own"  on public.profiles;

create policy "profiles: read all"   on public.profiles
  for select using (true);

create policy "profiles: insert own" on public.profiles
  for insert with check (auth.uid() = id);

create policy "profiles: update own" on public.profiles
  for update using (auth.uid() = id);

-- ---- posts ----------------------------------------------------------------
drop policy if exists "posts: read all"   on public.posts;
drop policy if exists "posts: insert own" on public.posts;
drop policy if exists "posts: update own" on public.posts;
drop policy if exists "posts: delete own" on public.posts;

create policy "posts: read all"   on public.posts
  for select using (true);

create policy "posts: insert own" on public.posts
  for insert with check (auth.uid() = author_id);

create policy "posts: update own" on public.posts
  for update using (auth.uid() = author_id);

create policy "posts: delete own" on public.posts
  for delete using (auth.uid() = author_id);

-- ---- likes ----------------------------------------------------------------
drop policy if exists "likes: read all"   on public.likes;
drop policy if exists "likes: insert own" on public.likes;
drop policy if exists "likes: delete own" on public.likes;

create policy "likes: read all"   on public.likes
  for select using (true);

create policy "likes: insert own" on public.likes
  for insert with check (auth.uid() = user_id);

create policy "likes: delete own" on public.likes
  for delete using (auth.uid() = user_id);

-- ---- comments -------------------------------------------------------------
drop policy if exists "comments: read all"   on public.comments;
drop policy if exists "comments: insert own" on public.comments;
drop policy if exists "comments: update own" on public.comments;
drop policy if exists "comments: delete own" on public.comments;

create policy "comments: read all"   on public.comments
  for select using (true);

create policy "comments: insert own" on public.comments
  for insert with check (auth.uid() = author_id);

create policy "comments: update own" on public.comments
  for update using (auth.uid() = author_id);

create policy "comments: delete own" on public.comments
  for delete using (auth.uid() = author_id);


-- ===========================================================================
-- Grants — the anon and authenticated roles need explicit table grants
-- on top of RLS policies, otherwise PostgREST will 401 on access.
-- ===========================================================================

grant usage on schema public to anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

grant select on public.posts to anon, authenticated;
grant insert, update, delete on public.posts to authenticated;

grant select on public.likes to anon, authenticated;
grant insert, delete on public.likes to authenticated;

grant select on public.comments to anon, authenticated;
grant insert, update, delete on public.comments to authenticated;


-- ===========================================================================
-- Done.
-- Verify with:
--   select tablename, rowsecurity from pg_tables where schemaname='public';
-- Expect rowsecurity = true for profiles, posts, likes, comments.
-- ===========================================================================
