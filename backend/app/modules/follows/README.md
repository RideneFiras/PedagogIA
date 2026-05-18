# Module — Follows

## Purpose
Directional social graph: teacher A follows teacher B. Powers (1) the "Suivre" button on every public profile, (2) the people-search follower / following sub-pages, and (3) the `scope=contacts` feed filter that scopes the chronological feed to authors the viewer follows.

## Public surface

Routes (mounted at `/profiles`):

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST   | `/profiles/{id}/follow`    | required | Idempotent — re-following an already-followed profile is a no-op. 400 on self-follow, 404 if target missing. |
| DELETE | `/profiles/{id}/follow`    | required | Idempotent — unfollowing someone you don't follow is a successful no-op. Same 400/404 contract. |
| GET    | `/profiles/{id}/followers` | optional | Paged list of people who follow `{id}`, newest first. `?limit=` (≤50) + `?offset=` (≤10_000). |
| GET    | `/profiles/{id}/following` | optional | Paged list of people `{id}` follows, newest first. Same paging. |

### Response — `FollowToggleResponse` (POST/DELETE)

```jsonc
{
  "following": true,         // post-toggle state — true after POST, false after DELETE
  "followers_count": 17,     // target profile's fresh follower count
  "following_count": 23      // target profile's fresh "is following" count
}
```

### Response — `Page[FollowerOut]` (GET list endpoints)

```jsonc
{
  "items": [
    {
      "author": { "id": "5f1c…", "full_name": "…", "school": "…", "avatar_url": "…" },
      "created_at": "2026-05-18T10:00:00Z"
    }
  ],
  "total": 17, "limit": 20, "offset": 0, "has_more": false
}
```

`FollowerOut.author` is **the counter-party**: the follower's profile for `/followers`, the followee's profile for `/following`. Same schema for both endpoints so the frontend renders the same card.

## Data
- `models.Follow` — composite PK `(follower_id, followee_id)`, plus `created_at` (server default `now()`). One row per directed pair.
- `migrations/0007_follows.sql` — table + indexes + RLS. Idempotent, runs via `mcp__supabase__apply_migration`.
- RLS: public read; insert/delete only by `auth.uid() = follower_id`; no UPDATE path (immutable row).
- Indexes: `follows_follower_idx (follower_id, created_at desc)` powers "who I follow" + the `scope=contacts` feed filter; `follows_followee_idx (followee_id, created_at desc)` powers "who follows me".

## Dependencies
- `profiles.service.get_or_404` for the target-exists check (404).
- `posts.schemas.AuthorMini` re-used as the embedded shape in `FollowerOut`.
- Used by:
  - `profiles.repository.list` + `profiles.repository.get` — compute `followers_count` / `following_count` and the viewer's `following: bool` via `repository.following_ids_for`.
  - `posts.repository.list_feed` — the `scope=contacts` query param filters posts to `author_id IN (following_ids_for(viewer))`.

## Conventions / gotchas
- **Self-follow** is rejected at three layers: a 400 in `service.follow`/`unfollow` (clean error to the client), the DB CHECK `follows_no_self`, and a frontend `<FollowButton>` that renders nothing when `profileId === viewer.id`.
- **Idempotency** is in-Python (SELECT-then-INSERT/DELETE). The composite PK guarantees uniqueness; we check first only to avoid an `IntegrityError` round trip on the hot "re-follow same profile" path.
- **Notification side-effect (1.5.F).** `service.follow` fires a `kind='follow'` notification to the followee — but ONLY on the actual insert path. `repository.insert_if_missing` now returns `bool` (True = inserted, False = idempotent no-op); the service notifies only on True. A 24h dedup window in `notifications.service.create` covers follow/unfollow/refollow churn within a single session as a second safeguard. The notification call is wrapped in try/except so it never blocks the follow response.
- **Counts on `ProfileOut`** are computed by `profiles.repository`, not here. Keeping the count subqueries co-located with the rest of profile reads avoids a second round trip for the public profile view.
- **No "block" semantics.** Out of scope for v1; revisit alongside moderation tooling.
- Rate-limited via slowapi (toggle: `30/minute` per-user; lists: `60/minute` per-IP). See `backend/app/main.py`.
