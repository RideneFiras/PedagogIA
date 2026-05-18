# Module — Posts

## Purpose
Teachers' shared resources / notes / fiches. Core social object — authored by a `Profile`, attracts `Like`s and `Comment`s, classified by optional `subject` + `level`.

## Public surface

Routes (mounted at `/posts`):

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/posts` | optional | Paginated feed with filters: `subject`, `level`, `region` (filters by author region), `author_id`, free-text `q` over title+body |
| POST | `/posts` | required | Create — refuses if caller has no `Profile` (409) |
| GET | `/posts/{id}` | optional | Single post with counts + `liked_by_me` |
| PATCH | `/posts/{id}` | required | Update own (403 if other's) |
| DELETE | `/posts/{id}` | required | Delete own (cascades likes + comments) |

Pagination via `?limit=` (≤50) + `?offset=` (≤10_000). Response is `Page[PostOut]` with `total`, `has_more`.

## Data
- `models.Post` — `author_id` FK to `profiles(id)`, ON DELETE CASCADE
- `models.PostAttachment` — `post_id` FK to `posts(id)` ON DELETE CASCADE, `url` (≤ 500), `position` (smallint). Eager-loaded via `lazy="selectin"`, ordered by `position`.
- `schemas.PostOut` includes flattened `AuthorMini`, `likes_count`, `comments_count`, `liked_by_me`, plus `attachments: list[AttachmentOut]`
- `PostCreate.attachment_urls: list[str]` (max **4** entries, each ≤ 500 chars) — uploaded direct-to-Supabase by the frontend, backend just persists the URLs
- `PostUpdate.attachment_urls: list[str] | None` — `None` leaves attachments alone; an empty list wipes them; any non-empty list replaces wholesale
- `repository.list_feed` builds the feed with two count-subqueries (`likes`, `comments`) + a `liked-by-me` subquery for the viewer, single round trip (no N+1)

## Dependencies
- `profiles.repository` to assert the author has a profile (POST blocker)
- `likes.models.Like`, `comments.models.Comment` for count subqueries
- Reference validators for `subject` / `level` ids
- Supabase Storage `post-attachments` bucket (public, 5 MB cap, jpeg/png/webp) — see `backend/migrations/0004_post_attachments.sql`. Uploads bypass the backend entirely; RLS on the bucket gates writes to `{auth.uid()}/...`

## Conventions / gotchas
- `repository.list_feed` joins **the author's `region`** (not a post column), so `?region=` filters by author location, not post.
- `repository.hydrate_one` exists to enrich a single post after create/update — keep it in sync if you add new count fields.
- Free-text search uses `lower(title) LIKE` + `lower(body) LIKE` — fine for MVP, swap for FTS later.
- `optional_user` dependency in `router.py` returns `None` on invalid token so anon callers see public posts without `liked_by_me`.
- Rate-limited via slowapi (see backend/app/main.py for limits).
- Attachment URLs are persisted verbatim — there's no backend validation that the URL actually points at the project's Supabase Storage bucket. RLS on the bucket + a public-bucket convention is the trust anchor; the field is constrained on length and count only.
- `service.update_own` replaces attachments wholesale when `attachment_urls` is provided (cascade="all, delete-orphan" handles row deletion). `None` is the "leave alone" signal — don't conflate with `[]`.
