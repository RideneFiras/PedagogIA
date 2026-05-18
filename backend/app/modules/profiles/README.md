# Module — Profiles

## Purpose
Owns the teacher's profile data: identity (`full_name`), workplace context (`school`, `region`), and what they teach (`subjects[]`, `bio`). One row per `auth.users.id`. Also hosts the people-search endpoint (Phase 1.5.E) — the discovery surface that powers the `/app/enseignants` page and the follower-recommendation flows.

## Public surface

Routes (mounted at `/profiles`):

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/profiles` | required | Onboarding — create caller's profile (409 if exists) |
| GET | `/profiles` | optional | **Phase 1.5.E** People-search — `?q=` (full_name OR school ILIKE), `?subject=` / `?level=` (array contains), `?region=` (exact), `?school=` (ILIKE), `?limit=` (≤50), `?offset=` (≤10_000). Newest profile first. Returns `Page[ProfileOut]` with `following` set per row when the caller is authenticated. |
| GET | `/profiles/me` | required | Read own (404 if not onboarded) |
| PATCH | `/profiles/me` | required | Partial update — accepts any subset of fields |
| GET | `/profiles/{id}` | optional | Public read (anyone can view a profile). `following` reflects whether the calling user follows this profile (false for anon callers / own profile). |

**Route order matters**: `GET /profiles` (people-search) is declared in `router.py` BEFORE `GET /profiles/{profile_id}`, otherwise the static path resolves through the dynamic one and the search endpoint becomes unreachable. Don't reorder.

## Data
- `models.Profile` — ORM (table `public.profiles`)
- `id: UUID` references `auth.users(id)` ON DELETE CASCADE — the JWT `sub` maps directly here
- `subjects: ARRAY(String)` — list of subject ids validated against `reference.SUBJECT_IDS`
- `levels: ARRAY(String)` — list of level ids validated against `reference.LEVEL_IDS` (multi-select; a teacher can teach CP + CE1). Added in migration `0002_profile_levels.sql`.
- `region: String | None` — region id validated against `reference.REGION_IDS`
- `avatar_url: String | None` — public URL of the uploaded profile photo (Supabase Storage `avatars` bucket). Capped at 500 chars in `ProfileBase`. Set client-side by `<AvatarUpload>` (direct-to-Storage) and persisted via `PATCH /profiles/me`. Storage RLS in `migrations/0003_avatar_storage_policies.sql` restricts writes to `auth.uid()/…`.
- `ai_credits_remaining: smallint NOT NULL DEFAULT 5` — Phase 2.A Smart Prep free-tier counter. Added by `migrations/0011_ai_credits.sql`. Surfaced on `ProfileOut` so the frontend can pre-render the "il te reste X crédits" caption without a second round trip. The `ai` module owns the decrement / refund choreography; this module is read-only with respect to it.
- `is_admin: boolean NOT NULL DEFAULT false` — Phase 2.C admin role flag. Added by `migrations/0012_admin_role.sql`. Surfaced on `ProfileOut` (read-only public field — the frontend uses it to conditionally render the "Administration" sidebar item). **Excluded from `ProfileUpdate`** — a teacher cannot elevate themselves via `PATCH /profiles/me`. The only paths to flip it are direct DB write (v1) or a future v1.1 admin-only role endpoint behind `require_admin`. Backend gating happens in `app.core.admin.require_admin`, not in this module; never trust the wire field for authorization.

Schemas: `schemas.ProfileCreate`, `ProfileUpdate`, `ProfileOut`, `ProfileSearchFilters`. Validators reject unknown subject / region / level ids loudly.

### `ProfileOut` shape (Phase 1.5.E additions)

```jsonc
{
  "id": "…", "full_name": "…", "school": "…", "region": "…",
  "subjects": [...], "levels": [...], "bio": "…", "avatar_url": "…",
  "followers_count": 17,    // people who follow this profile
  "following_count": 23,    // people this profile follows
  "following": true,        // viewer follows this profile (false for anon / own profile)
  "ai_credits_remaining": 5, // Phase 2.A — Smart Prep free-tier counter
  "is_admin": false,        // Phase 2.C — read-only public flag; gating happens in app.core.admin
  "created_at": "…", "updated_at": "…"
}
```

The three new fields are computed by `service.read_with_counts` / `service.search`, both of which delegate the count queries to `follows.repository` (see Dependencies). Defaults are zero / false so any code path that builds a `ProfileOut` directly (tests, fixtures) still passes validation.

## Dependencies
- `app.core.deps` (`get_db`, `require_user`)
- `app.modules.reference.data` for whitelist validation
- `app.modules.follows.repository` — `followers_count`, `following_count`, `exists`, `following_ids_for` (used by `service.read_with_counts` + `service.search` to hydrate the social-graph fields on `ProfileOut`). Imported lazily inside the service to break the profiles ↔ follows circular dependency.
- Used by: `posts` (FK author), `comments` (FK author), `follows` (FK both endpoints)

## Conventions / gotchas
- **Never mutate `id`** — it's the PK and FK target.
- Backend `PATCH` accepts partial updates (`model_dump(exclude_unset=True)`). Clearing a field requires sending `null` explicitly.
- The frontend onboarding form sends `null` for empty `school`/`region`/`bio` — keep that contract.
- `service.create_for_user` 409s if a profile already exists for the user. Use `PATCH` to update.
- **Route ordering** (see above) — static paths before dynamic. Adding a new `/profiles/<something>` route? Put it above `/profiles/{profile_id}` in the router file.
- **People-search `?q=` must be `min_length=1` when present** — empty string returns 422, mirroring `/posts?q=`. To "no query" call with `?q=` absent entirely.
- **`following` flag on search results**: computed in one round trip via `follows.repository.following_ids_for(viewer)` then in-Python set lookup — no N+1.
- **Follower / following counts on search results**: per-row COUNT subqueries (two cheap indexed queries each). Acceptable for `limit ≤ 50`; batch later if discovery becomes a hot surface.
- Rate-limited via slowapi (see backend/app/main.py for limits).
