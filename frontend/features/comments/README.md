# Feature — Comments

## Purpose
Discussion thread under a single post: composer + flat list, with delete-own.

## Public surface
- `<CommentsThread postId initial viewer onCountChange?>` — used inside `<PostDetail>`

## Dependencies
- `@/lib/api/client` `api()` for POST + DELETE
- `@/lib/utils/avatar` for author avatars
- `framer-motion` `AnimatePresence` for enter/exit animations
- `next/link` for author-name links to `/app/profile/<author.id>`

## Behavior
- New comment appears at the **bottom** (chronological ascending).
- Delete on your own comment only — trash icon shows only when `c.author.id === viewer.id`. Server enforces 403 if anyone tries.
- Delete is optimistic — roll back on failure.
- `onCountChange` lets the parent (`PostDetail`) reflect the updated count in the post header.

## Conventions / gotchas
- Body capped at 2000 chars (matches backend Pydantic + DB CHECK).
- No "reply to comment" — keep the thread flat. If you ever add nesting, redesign the data model (`parent_id`) and the schema.
- No edit endpoint exists yet; the trash button is the only mutation on a comment.
