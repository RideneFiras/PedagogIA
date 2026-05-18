# Module — Comments

## Purpose
Threaded discussion under a post. Flat (no replies-to-replies) by design — single conversation per post.

## Public surface

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/posts/{post_id}/comments` | – | Paginated, chronological ascending |
| POST | `/posts/{post_id}/comments` | required | Add a comment to the post |
| DELETE | `/comments/{id}` | required | Delete own (403 otherwise) |

## Data
- `models.Comment` — `post_id` FK + `author_id` FK (to `profiles`, not `auth.users` — author must be onboarded)
- `schemas.CommentOut` reuses `AuthorMini` from `posts.schemas`

## Dependencies
- `posts.service.get_or_404` for existence check
- `profiles.models.Profile` via FK; deletion cascades
- `notifications.service.create` — side-effect: `service.create` fires a `kind='comment'` notification to the post author on every successful comment. Comments are NEVER deduped (unlike `like`/`follow`) — every comment is its own event. The notification call is wrapped in try/except so a notification failure never blocks the comment response.

## Conventions / gotchas
- No edit endpoint yet — only delete. Add `PATCH /comments/{id}` if needed; mirror RLS.
- `service.list_for_post` currently does the count via a second query — fold into the main statement if hot.
- Body capped at 2000 chars at both the Pydantic and DB-CHECK layers.
- DELETE responds 204, not the deleted resource — frontend should remove from list locally.
- Rate-limited via slowapi (see backend/app/main.py for limits).
