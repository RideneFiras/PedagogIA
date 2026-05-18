# Feature — Notifications

## Purpose
In-app notifications UI: the bell-with-dot indicator in the chrome (sidebar + bottom-tab + top-bar) and the `/app/notifications` page that renders a chronological list of sentence-form notifications.

## Public surface
- `<NotificationsBell variant="sidebar" | "mobile-tab">` — chrome slot. Polls `/me/notifications/unread-count` every 30s and renders a red dot when `count > 0`. NO number on screen ever (CLAUDE.md §1 — sentence-form rule).
- `<NotificationsList initial viewerId>` — full-page list. Auto-marks-all-read 2s after mount, supports per-row mark-on-click, and exposes the "Tout marquer comme lu" button.
- Consumed by:
  - `frontend/features/app/Sidebar.tsx` — desktop sidebar bell.
  - `frontend/features/app/BottomTabBar.tsx` — mobile tab bar bell.
  - `frontend/features/app/TopBar.tsx` — mobile sticky top-bar bell (mirrors the bottom-bar polling for cases where the bottom bar is hidden e.g. by the virtual keyboard).
  - `frontend/app/app/(shell)/notifications/page.tsx` — the list page.

## Sentence templates (source of truth)

Per `kind`, rendered by `<NotificationsList>`'s internal `<Sentence>` component:

- `like`    → `<strong>{first}</strong> a aimé «&nbsp;{post_title}&nbsp;».` (falls back to `… a aimé ta publication.` when `post.title` is empty/missing)
- `comment` → `<strong>{first}</strong> a commenté «&nbsp;{post_title}&nbsp;».` (falls back to `… a commenté ta publication.`) — comment body excerpt rendered below in `« … »` styling.
- `follow`  → `<strong>{first}</strong> t'a suivi(e).`

`first` is the actor's first whitespace-separated name token. Fallback `"Quelqu'un"` if the actor's `full_name` is empty.

**Reactions beyond plain like** (Phase 1.5.C) all surface as `kind: 'like'` on the wire — the per-reaction-kind nuance is not stored on the notification. v1 keeps copy simple ("a aimé") regardless of the actor's chosen reaction; if we ever want "a réagi avec ❤️", that's a frontend-only change (look up the actor's current reaction on the post).

## Behaviour

- **Polling**: `/me/notifications/unread-count` every 30s + on window `focus`. Trade-off picked over 10s polling (battery / backend pressure) and over 60s polling (freshness). Realtime via Supabase channels is a Phase 2 polish.
- **Optimistic dot clear** on entering `/app/notifications` — the bell flips to "no dot" immediately, even before the auto-mark-all fires.
- **Auto-mark-all on the page**: 2s after `<NotificationsList>` mounts, it fires `POST /me/notifications/read-all`. Long enough that the visual unread-bar is perceptible on glance, short enough that the bell-dot drops fast. The endpoint is idempotent.
- **Per-row mark**: clicking a row fires `POST /me/notifications/{id}/read` AND navigates to the relevant resource (post detail for `like`/`comment`, actor profile for `follow`).
- **Empty state**: `Aucune notification pour l'instant. Quand quelqu'un réagit, commente ou te suit, tu le verras ici.`

## Dependencies
- `@/components/ui/Avatar` for actor rendering.
- `@/lib/api/client` `api()` helper for browser-side fetches.
- `@/types/api` — `Notification`, `Page<T>`, `UnreadCount`, `MarkAllReadResponse`.
- `lucide-react` icons: `Bell`, `CheckCheck`.

## Conventions / gotchas
- **No numbers in copy.** This is non-negotiable per CLAUDE.md §1. The bell renders a *visual* indicator (red dot) but the count NEVER leaves the network layer for the user-visible string. If a future contributor adds "5 nouveaux" anywhere, revert it.
- **Polling is cheap but not free.** Don't shorten the 30s interval without measuring. The backend's `notifications_recipient_unread_idx` partial index makes the count query effectively constant-time, but every tab open multiplies the load.
- **Dot ring matches the bg.** The red dot has `ring-2 ring-bg` so it punches cleanly against the bell stroke. If you change the chrome background colour, update the ring too.
- The page is `force-dynamic` — never cache.
- The `<NotificationsBell>` lives outside any error boundary; a fetch failure is swallowed so a backend hiccup doesn't blow up the chrome.

## Hand-off
- 1.5.I (DMs) should mirror this bell-dot + sidebar pattern for the Messages tab — same visual idiom (dot indicator, no count). Polling shape transfers as-is; switch both surfaces to Supabase Realtime in one pass when that lands.
