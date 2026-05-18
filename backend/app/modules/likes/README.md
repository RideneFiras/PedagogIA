# Module — Likes

## Purpose
Records a teacher's "validation" of a post. One like per user per post.

## Public surface

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/posts/{post_id}/like` | required | Toggle — adds if absent, removes if present. Returns `{liked, likes_count}`. |

## Data
- `models.Like` — `(post_id, user_id)` UNIQUE constraint at the DB level
- `user_id` references `auth.users(id)` directly (no FK to `profiles` — a user can like before completing onboarding? currently they can't post without a profile, but read access doesn't require one)
- ON DELETE CASCADE from both `posts` and `auth.users`

## Dependencies
- `posts.service.get_or_404` for existence check
- Used by: `posts.repository.list_feed` (count subquery + viewer-liked-set)

## Conventions / gotchas
- `service.toggle` does a SELECT then INSERT-or-DELETE in the same session — there's a TOCTOU window. RLS at the DB level enforces ownership; the UNIQUE constraint prevents duplicates. For now acceptable.
- The endpoint is `/posts/{post_id}/like` (singular, not `/likes`) — composed inside the post resource.
- Backend returns the **fresh likes_count** so the frontend can reconcile its optimistic update.
- Rate-limited via slowapi (see backend/app/main.py for limits).
