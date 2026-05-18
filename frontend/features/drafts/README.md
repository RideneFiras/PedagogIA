# Feature — Drafts

## Purpose
Author-only listing of private post drafts (`/app/drafts`). Drafts never leak through the public feed; this page is the single entry point for the caller to see, publish, edit, or delete them.

## Public surface
- `<DraftsPage initialDrafts reference>` — client component rendered by `app/app/(shell)/drafts/page.tsx`. Hydrates from a server fetch to `GET /me/drafts` and manages local optimistic removal of cards after publish/delete.

## Data
- Consumes the shared `Post` (with `is_draft`, `published_at`) and `ReferenceData` types from `@/types/api`.
- "Publier" → `PATCH /posts/{id}` with `{ is_draft: false }` then `router.push('/app/posts/{id}')`.
- "Modifier" → `Link` to `/app/posts/{id}?edit=1` (the existing detail/edit affordance). No inline edit on this page on purpose.
- "Supprimer" → `DELETE /posts/{id}` after a native `window.confirm`.

## Dependencies
- `@/lib/api/client` for mutations; `@/lib/api/server` (in the route page) for the initial fetch.
- `lucide-react` icons: `BookmarkPlus`, `BookOpen`, `GraduationCap`, `Pencil`, `Send`, `Trash2`.
- Shared CSS classes from `globals.css`: `.card`, `.btn-primary`, `.btn-outline`, `.chip`, `.chip-display`, `.text-h1`, `.text-h2`, `.text-h3`, `.text-body`, `.text-caption`, `.field-error`.

## Conventions / gotchas
- **Server fetch is `cache: "no-store"`** — drafts change immediately when the user publishes; SSR cache would lie.
- **No likes / comments / share row** — drafts have none by definition (never public). The action row carries only the three operations a draft supports.
- **Cover thumbnail** — shows the first attachment as a 96 px square on `sm:` and up. Hidden on mobile to keep the card compact.
- **Optimistic removal** — both publish and delete drop the row from local state before the server confirms. On publish failure we keep the row + surface an inline error; on delete failure we keep the row + surface the error.
- **Edit route** — `/app/posts/{id}?edit=1` is the same affordance the feed's 3-dot menu uses. A dedicated `/app/posts/{id}/edit` page is a future stub.
