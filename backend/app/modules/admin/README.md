# Module — Admin

## Purpose
Phase 2.C — admin panel backend. Read-only dashboard of teachers + a single write action (top up AI credits) for the platform owner / operations team. Gated end-to-end by `app.core.admin.require_admin`; never exposed to a non-admin caller.

## Public surface

Routes (mounted at `/admin`):

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET  | `/admin/users`                   | admin-only | Paged list. `?q=` ILIKE on full_name OR school, `?limit=` (≤50), `?offset=` (≤10_000). Order: `last_active DESC NULLS LAST`. |
| GET  | `/admin/users/{user_id}`         | admin-only | Single-user detail. Same shape as a list row. 404 if missing. |
| POST | `/admin/users/{user_id}/credits` | admin-only | Top up AI credits. Body `{amount: 1..100}`. Audited in `public.admin_credit_grants`. |

Wire shapes:

```jsonc
// GET /admin/users — one row (item of Page[AdminUserOut])
{
  "id": "…", "full_name": "Fatma Trabelsi", "school": "Lycée El Manar",
  "region": "tunis", "subjects": ["mathematiques"], "levels": ["lycee-3"],
  "bio": "…", "avatar_url": "https://…",
  "ai_credits_remaining": 5, "is_admin": false,
  "post_count": 12,
  "last_post_at": "2026-05-12T08:23:00Z",
  "last_active":  "2026-05-17T14:01:00Z",
  "created_at": "…", "updated_at": "…"
}

// POST /admin/users/{id}/credits — request
{ "amount": 10 }

// POST /admin/users/{id}/credits — response
{
  "user_id": "…",
  "credits_remaining": 15,
  "granted_by": "…",
  "granted_at": "2026-05-18T09:14:01Z"
}
```

## Data
- `public.profiles.is_admin` — `boolean NOT NULL DEFAULT false`, added by `migrations/0012_admin_role.sql`. Source of truth for the admin gate. **Read-only from the public API** — the `ProfileUpdate` schema excludes it on purpose (a teacher cannot elevate themselves via PATCH /profiles/me). To grant admin in v1, run `update public.profiles set is_admin = true where id = '<uuid>';` directly in Supabase SQL editor.
- `public.admin_credit_grants` — append-only audit log of credit top-ups. Columns: `id`, `target_user_id`, `granted_by`, `amount (1..100)`, `created_at`. RLS: target can read own grants; admins can read all; admins can insert. No UPDATE / DELETE policies. Added in the same migration.
- Schemas in `schemas.py`: `AdminUserOut`, `CreditTopUpRequest`, `CreditTopUpResponse`. Aggregates on `AdminUserOut`: `post_count`, `last_post_at`, `last_active`.

`last_active = greatest(profile.updated_at, max(post.updated_at), max(comment.created_at))` — drives the table sort.

## Dependencies
- `app.core.admin.require_admin` — the single gate. Every route depends on it.
- `app.core.deps` (`get_db`) — DB session.
- `app.core.pagination.Page` — generic page wrapper.
- `app.modules.profiles.repository.get` — used inside `require_admin` to load the caller's profile from DB on every call (never trusts the wire `is_admin` field).
- Used by: nothing else in the backend. The admin module is a leaf consumer.

## Conventions / gotchas
- **Gate is route-level, not RLS.** RLS on `profiles` still allows public reads of every row (including `is_admin`); the actual admin check happens in FastAPI via `require_admin`. Rationale: tightening RLS to "admin SELECTs" would require whitelisting every admin-only table individually, whereas route gating in one place is far easier to audit and matches every other write path in the API.
- **`require_admin` re-reads from DB every call** — no caching of the role flag. Cheap (one indexed PK lookup) and revocation-safe.
- **`is_admin` is in `ProfileOut` but NOT in `ProfileUpdate`.** This is load-bearing — see security note above.
- **Credit top-up is atomic.** `repository.top_up_credits` runs the UPDATE on `profiles` and the INSERT on `admin_credit_grants` in the same transaction, then commits once at the end. Either both land or both roll back.
- **Amount bounds (1..100) live in three places** — `CreditTopUpRequest` (Pydantic), the audit table CHECK constraint (`amount > 0 and amount <= 100`), and a `max="100"` on the frontend input. Defense in depth.
- **No suspend / delete / role-edit endpoints in v1.** Owner-confirmed deferral to v1.1. When v1.1 lands, those routes also go behind `require_admin`.
- **Raw SQL (`text()`) for aggregates** — the correlated subqueries for `post_count` / `last_post_at` / `last_active` read more naturally than chained ORM expressions, and the query surface is small (two reads + one write). Parameterised everywhere; no f-string SQL touches user input.
- **404 vs 403** — missing profile is 404 ("Profil introuvable."), non-admin is 403 ("Réservé aux administrateurs."). The frontend distinguishes these (onboarding redirect vs straight `/app` redirect).
- **Rate limits stay declarative** even though `limiter.enabled = False` globally (see `app/main.py`). They self-document the intended budget.
