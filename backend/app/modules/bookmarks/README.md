# Module — Bookmarks

## Purpose
Private "garder pour plus tard" saves on posts (Phase 1.5.H). A teacher bookmarks any public post and revisits the set from the "Mes ressources" tab on their own profile. Bookmarks are silent — the post author is NOT notified (mirrors Facebook saves).

## Public surface

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/posts/{post_id}/bookmark` | required | Idempotent toggle. 404 if post missing or hidden by RLS (someone else's draft). Returns `BookmarkToggleResponse`. |
| GET  | `/me/bookmarks`             | required | Paged list of the caller's bookmarked posts, newest bookmarked first. `?limit=` (≤50) + `?offset=` (≤10_000). Returns `Page[PostOut]`. |

### Response — `BookmarkToggleResponse` (POST)

```jsonc
{ "bookmarked": true }   // true after insert, false after delete
```

### Response — `Page[PostOut]` (GET `/me/bookmarks`)

Same shape as the feed — full `PostOut` rows with counts, reactions, attachments, plus `bookmarked_by_me: true` (trivially — they reached this list BECAUSE they bookmarked these posts).

### Toggle semantics

| Existing row | Result |
|---|---|
| none | INSERT → `bookmarked=true` |
| present | DELETE → `bookmarked=false` |

A second call with the same (user, post) flips state cleanly — no duplicate rows possible (composite PK).

## Data
- `models.Bookmark` — composite PK `(user_id, post_id)` + `created_at` (server default `now()`). No `id` column, no UPDATE path. ON DELETE CASCADE from both `profiles` and `posts`.
- `migrations/0010_bookmarks.sql` — table + index + RLS. Idempotent, runs via `mcp__supabase__apply_migration`.
- RLS: SELECT / INSERT / DELETE gated to `auth.uid() = user_id`. No UPDATE policy (row is immutable). Bookmarks are private — no other user (not even the post author) can see who bookmarked what.
- Index: `bookmarks_user_idx (user_id, created_at desc)` powers the paginated "Mes ressources" listing (newest first).

## Repository
- `exists(db, user_id, post_id) -> bool` — single-row probe via composite PK; cheap (~ms).
- `insert(db, user_id, post_id)` / `delete(db, user_id, post_id)` — primitive writes; caller guards with `exists` to keep toggle idempotent without `IntegrityError` round trips.
- `list_posts_for_user(db, user_id, limit, offset) -> (rows, total)` — joins `Bookmark` → `Post`, defensively filters drafts (`Post.is_draft = false`) on top of the RLS posts policy. Ordered by `bookmarks.created_at DESC`. Returns `(post, bookmark_edge)` tuples.
- `bookmarked_ids_for(db, user_id, post_ids) -> set[uuid]` — single-trip subset filter used by `posts.repository.list_feed` to populate `bookmarked_by_me` per row across the feed page.

## Dependencies
- `posts.service.get_or_404` — existence + RLS-visibility check before any toggle.
- `posts.repository.hydrate_one` + `posts.service._to_out` — reused on the listing path so a "Mes ressources" row is shape-identical to a feed row.
- Used by `posts.repository` (`list_feed` + `hydrate_one`) to compute `bookmarked_by_me: bool` on every `PostOut`. Lazy import inside the post repository to avoid a posts ↔ bookmarks cycle at module load time.

## Conventions / gotchas
- **Silent save.** No notification fires on insert (privacy — Facebook posture, locked by NEXT_STEPS §1.5.H). The bookmarks module never touches `notifications.service`.
- **Drafts cannot be bookmarked.** RLS on `posts` hides drafts from non-authors, so a foreign-draft `post_id` already 404s at `get_post_or_404`. As a second guard, `repository.list_posts_for_user` filters `Post.is_draft = false` — so an author who bookmarks their own post and later reverts it to a draft sees it silently drop from "Mes ressources" rather than leaking a private state.
- **Toggle is in-Python (SELECT-then-INSERT/DELETE)**, mirroring `follows` for symmetry. The composite PK guarantees uniqueness at the DB level; the in-Python check avoids an `IntegrityError` round trip on the hot "re-bookmark" path. There's a small TOCTOU window between SELECT and write — two concurrent toggles from the same user on the same post can produce a brief 500. Acceptable for v1 (Facebook saves don't reconcile that case either).
- **Wire shape on `PostOut.bookmarked_by_me`** defaults to `False` for anon viewers — bookmarks are an authenticated-only surface, but the field is always present so the frontend can treat it as a plain boolean without optional chaining everywhere.
- **No "who bookmarked this" endpoint.** Bookmarks are private; no public read path exists in v1. If a future "popular saves" surface ships, it would aggregate counts, not expose users.
- **Pagination cap**: `limit ≤ 50`, `offset ≤ 10_000` (shared `PageParams` convention). The frontend "Mes ressources" tab uses `limit=20`.
- Rate-limited via slowapi: toggle `30/minute` per-user; list `60/minute` per-user. Limits live on the route decorators; see `backend/app/main.py` for the kill-switch.
