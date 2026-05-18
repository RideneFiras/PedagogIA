# Module — Likes

## Purpose
Records a teacher's reaction to a post. One reaction per (user, post) — switching reaction kind is supported, double-reacting is not. Phase 1.5.C extended the legacy "❤️ like" surface into six Facebook-style kinds.

## Public surface

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/posts/{post_id}/like` | required | Toggle / switch. Body `{ "kind": "<reaction>" }` (optional). Returns `LikeResponse`. |
| GET  | `/posts/{post_id}/reactions` | optional | Paginated reactor list (Phase 1.5.D). Query: `kind=` (one of `like/heart/bravo/inspiring/same/applause`, optional), `limit=` (default 20, max 50), `offset=` (default 0, max 10000). Returns `Page[ReactorOut]`. Newest reactor first. |

### Request — `LikePayload`

```jsonc
{ "kind": "like" }          // default — empty body is equivalent (legacy clients)
{ "kind": "bravo" }         // any of: like | heart | bravo | inspiring | same | applause
```

### Response — `LikeResponse`

```jsonc
{
  "liked": true,            // back-compat: true if the caller now has *any* reaction
  "likes_count": 17,        // back-compat: total reactions across all kinds
  "kind": "bravo",          // the caller's current reaction kind, or null if just removed
  "reactions_summary": { "like": 12, "heart": 3, "bravo": 2 }  // per-kind counts (missing = 0)
}
```

### Toggle semantics

| Existing row | Body kind | Result |
|---|---|---|
| none | `X` | INSERT with kind `X` → `liked=true`, `kind=X` |
| `X` | `X` | DELETE → `liked=false`, `kind=null` (same kind toggles off) |
| `X` | `Y` | UPDATE kind to `Y` → `liked=true`, `kind=Y` |

### Response — `Page[ReactorOut]` (GET `/posts/{post_id}/reactions`)

```jsonc
{
  "items": [
    {
      "author": {
        "id": "5f1c…",
        "full_name": "Khadija Ben Salah",
        "school": "Collège Ibn Khaldoun, La Marsa",
        "avatar_url": "https://…/avatars/5f1c.jpg"
      },
      "kind": "bravo",
      "created_at": "2026-05-18T09:14:22.103Z"
    }
  ],
  "total": 17,
  "limit": 20,
  "offset": 0,
  "has_more": false
}
```

## Data
- `models.Like.kind: str` mirrors the Postgres enum `public.reaction_kind` (`like, heart, bravo, inspiring, same, applause`). DB column has `not null default 'like'` so legacy inserts without an explicit kind still work.
- `models.Like` keeps the `(post_id, user_id)` UNIQUE constraint — one reaction per teacher per post, regardless of kind.
- `schemas.ReactionKind` is the Pydantic `Literal` source-of-truth at the API edge. Mirrors the frontend `ReactionKind` union in `types/api.ts` and the constants in `features/posts/reactions.ts` — keep all three in sync.
- `schemas.ReactorOut = { author: AuthorMini, kind: ReactionKind, created_at: datetime }` — one row in the reactor list. `AuthorMini` is re-exported from `posts.schemas`.
- ON DELETE CASCADE from both `posts` and `auth.users`.

## Repository

- `list_reactors(db, *, post_id, kind, limit, offset) -> (rows, total)` — joins `Like` → `Profile` on `Profile.id == Like.user_id` (Like.user_id is a bare UUID, NOT a mapped FK on the ORM, so we attach the joined profile to each Like as `like.author` for the service to consume). ORDER BY `created_at DESC`. `total` is the unpaginated count under the same filter.

## Dependencies
- `posts.service.get_or_404` for existence check
- `notifications.service.create` — side-effect: `service.toggle` fires a `kind='like'` notification to the post author when a reaction is ADDED or SWITCHED (NOT when removed). Reactions beyond plain like all map to `kind='like'` so the dedup window (24h, suppressed in the notifications service) treats kind-switch storms as a single event. The notification call is wrapped in try/except — a notification failure never blocks the like response.
- Used by: `posts.repository` for the `reactions_summary` + `my_reaction` fields on `PostOut` (single-row trip via `(post_id, kind)` index `likes_post_kind_idx`)

## Conventions / gotchas
- `service.toggle` does a SELECT then INSERT/UPDATE/DELETE in the same session — there's a TOCTOU window. The DB UNIQUE constraint prevents duplicates; the catch is two concurrent reactions from the same user can produce a brief 500. Acceptable for v1.
- The endpoint is `/posts/{post_id}/like` (singular, kept for URL stability across the 1.5.C cutover) — internally it handles all six reaction kinds, not just `like`.
- **Backward compat**: legacy clients POST with NO body. FastAPI parses that as `payload=None`, the router falls back to `kind="like"`, and the wire response still contains the old `{liked, likes_count}` shape (plus new fields old clients ignore).
- The default `'like'` on the DB column is intentional — do NOT drop it. It's the safety net for any client that bypasses the Pydantic layer.
- `reactions_summary` omits zero-count kinds (compact payload). Frontends that want a strict `Record<ReactionKind, number>` should fill missing kinds with 0 on the client.
- Rate-limited via slowapi (see `backend/app/main.py` for limits).
- Migration: `backend/migrations/0006_like_reactions.sql` creates the enum (idempotent do-block), adds the column with default, and the `(post_id, kind)` index for aggregations.
