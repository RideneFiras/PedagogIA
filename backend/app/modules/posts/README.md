# Module — Posts

## Purpose
Teachers' shared resources / notes / fiches. Core social object — authored by a `Profile`, attracts `Like`s and `Comment`s, classified by optional `subject` + `level`.

## Public surface

Routes (mounted at `/posts`):

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/posts` | optional | Paginated feed with filters: `subject`, `level`, `region` (filters by author region), `author_id`, free-text `q` over title+body, `scope` (`all`/`contacts`). Drafts are always excluded. |
| POST | `/posts` | required | Create — refuses if caller has no `Profile` (409). `is_draft=true` saves privately. |
| GET | `/posts/{id}` | optional | Single post with counts + `liked_by_me`. Non-authors fetching a draft get 404 via RLS. |
| PATCH | `/posts/{id}` | required | Update own (403 if other's). Flipping `is_draft` true→false sets `published_at` if null. |
| DELETE | `/posts/{id}` | required | Delete own (cascades likes + comments) |
| GET | `/me/drafts` | required | Caller's own drafts, newest first. Paged (`limit ≤ 50`). |

Pagination via `?limit=` (≤50) + `?offset=` (≤10_000). Response is `Page[PostOut]` with `total`, `has_more`.

## Data
- `models.Post` — `author_id` FK to `profiles(id)`, ON DELETE CASCADE. `is_draft: bool` (default false) + `published_at: datetime | None` (set on first publish; stays null while a draft). Partial index `posts_is_draft_idx` on `(is_draft, author_id, created_at desc) where is_draft = true` powers the drafts listing.
- `models.PostAttachment` — `post_id` FK to `posts(id)` ON DELETE CASCADE, `url` (≤ 500), `position` (smallint). Eager-loaded via `lazy="selectin"`, ordered by `position`.
- `schemas.PostOut` includes flattened `AuthorMini`, `likes_count`, `comments_count`, `liked_by_me`, plus `attachments: list[AttachmentOut]`. **Phase 1.5.C** added `reactions_summary: dict[str, int]` (per-kind counts, e.g. `{"like": 12, "heart": 3}`; missing kinds = 0) and `my_reaction: str | None` (the viewer's current reaction kind, or null if none / anon). **Phase 1.5.H** added `bookmarked_by_me: bool` (True when the viewer has saved this post; defaults False for anon viewers — bookmarks are an authenticated-only surface). `liked_by_me` + `likes_count` stay in the payload as the back-compat aliases for legacy clients.
- `PostCreate.attachment_urls: list[str]` (max **4** entries, each ≤ 500 chars) — uploaded direct-to-Supabase by the frontend, backend just persists the URLs
- `PostUpdate.attachment_urls: list[str] | None` — `None` leaves attachments alone; an empty list wipes them; any non-empty list replaces wholesale
- `repository.list_feed` builds the feed with two count-subqueries (`likes`, `comments`) + a `liked-by-me` subquery for the viewer, single round trip (no N+1). Phase 1.5.C adds two extra batched aggregations over the **page's** post ids: `reactions_summaries_for_posts` (per-kind counts, indexed by `likes_post_kind_idx`) and `my_reactions_for_posts` (viewer's reaction kind per post). Phase 1.5.H adds one more round trip — `bookmarks.repository.bookmarked_ids_for` — over the same page ids to populate `bookmarked_by_me`. Bounded by `limit ≤ 50` so still effectively constant-time per request.

## Dependencies
- `profiles.repository` to assert the author has a profile (POST blocker)
- `likes.models.Like`, `comments.models.Comment` for count subqueries
- Reference validators for `subject` / `level` ids
- Supabase Storage `post-attachments` bucket (public, 5 MB cap, jpeg/png/webp) — see `backend/migrations/0004_post_attachments.sql`. Uploads bypass the backend entirely; RLS on the bucket gates writes to `{auth.uid()}/...`

## Conventions / gotchas
- `repository.list_feed` joins **the author's `region`** (not a post column), so `?region=` filters by author location, not post.
- **`scope=contacts` (Phase 1.5.E)** restricts the feed to posts whose `author_id` is in the viewer's `follows` set. Anon viewers silently fall back to the public feed (no 401). The follow-set is fetched as a subquery on `Follow.follower_id == viewer_id`, indexed by `follows_follower_idx`. The `app.modules.follows.models.Follow` import is lazy inside `repository.list_feed` to avoid a posts ↔ follows ↔ profiles cycle at module load time.
- `repository.hydrate_one` exists to enrich a single post after create/update — keep it in sync if you add new count fields. As of 1.5.C it also computes `reactions_summary` (per-kind aggregation) and `my_reaction` (viewer's kind) so a freshly-created or freshly-patched post returns the same shape as a feed row.
- Free-text search uses `lower(title) LIKE` + `lower(body) LIKE` — fine for MVP, swap for FTS later.
- `optional_user` dependency in `router.py` returns `None` on invalid token so anon callers see public posts without `liked_by_me`.
- Rate-limited via slowapi (see backend/app/main.py for limits).
- Attachment URLs are persisted verbatim — there's no backend validation that the URL actually points at the project's Supabase Storage bucket. RLS on the bucket + a public-bucket convention is the trust anchor; the field is constrained on length and count only.
- `service.update_own` replaces attachments wholesale when `attachment_urls` is provided (cascade="all, delete-orphan" handles row deletion). `None` is the "leave alone" signal — don't conflate with `[]`.
- **Drafts (Phase 1.5.J)**: the public feed filter in `repository.list_feed` explicitly excludes drafts (`Post.is_draft.is_(False)`) on top of the RLS SELECT policy `is_draft = false or auth.uid() = author_id`. Defense in depth — both layers must hide drafts for the contract to hold. RLS-only would leak the author's own drafts into their feed.
- **`published_at` lifecycle**: stays `null` while the post is a draft, gets stamped once when `is_draft` flips True → False, and is **not** re-stamped on subsequent drafts/republish cycles. Reads that need "first public moment" should use `published_at ?? created_at` (most existing rows pre-date the column and have `published_at = null`).
- **`GET /me/drafts` is author-scoped**: it lives under `/me/`, not `/posts/`, because drafts belong to the caller and never to a post id. The `drafts_router` is exported from `router.py` and mounted in `main.py`.
