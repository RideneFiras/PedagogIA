# Module — Profiles

## Purpose
Owns the teacher's profile data: identity (`full_name`), workplace context (`school`, `region`), and what they teach (`subjects[]`, `bio`). One row per `auth.users.id`.

## Public surface

Routes (mounted at `/profiles`):

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/profiles` | required | Onboarding — create caller's profile (409 if exists) |
| GET | `/profiles/me` | required | Read own (404 if not onboarded) |
| PATCH | `/profiles/me` | required | Partial update — accepts any subset of fields |
| GET | `/profiles/{id}` | – | Public read (anyone can view a profile) |

## Data
- `models.Profile` — ORM (table `public.profiles`)
- `id: UUID` references `auth.users(id)` ON DELETE CASCADE — the JWT `sub` maps directly here
- `subjects: ARRAY(String)` — list of subject ids validated against `reference.SUBJECT_IDS`
- `levels: ARRAY(String)` — list of level ids validated against `reference.LEVEL_IDS` (multi-select; a teacher can teach CP + CE1). Added in migration `0002_profile_levels.sql`.
- `region: String | None` — region id validated against `reference.REGION_IDS`
- `avatar_url: String | None` — public URL of the uploaded profile photo (Supabase Storage `avatars` bucket). Capped at 500 chars in `ProfileBase`. Set client-side by `<AvatarUpload>` (direct-to-Storage) and persisted via `PATCH /profiles/me`. Storage RLS in `migrations/0003_avatar_storage_policies.sql` restricts writes to `auth.uid()/…`.

Schemas: `schemas.ProfileCreate`, `ProfileUpdate`, `ProfileOut`. Validators reject unknown subject / region ids loudly.

## Dependencies
- `app.core.deps` (`get_db`, `require_user`)
- `app.modules.reference.data` for whitelist validation
- Used by: `posts` (FK author), `comments` (FK author)

## Conventions / gotchas
- **Never mutate `id`** — it's the PK and FK target.
- Backend `PATCH` accepts partial updates (`model_dump(exclude_unset=True)`). Clearing a field requires sending `null` explicitly.
- The frontend onboarding form sends `null` for empty `school`/`region`/`bio` — keep that contract.
- `service.create_for_user` 409s if a profile already exists for the user. Use `PATCH` to update.
- Rate-limited via slowapi (see backend/app/main.py for limits).
