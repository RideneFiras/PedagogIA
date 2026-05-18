# Feature — Messages

## Purpose
Direct-message UI (Phase 1.5.I). 1-to-1 conversations between teachers — Messenger-style: conversations list, thread view with reverse-chronological messages, send composer with Enter-to-send. Polling for now; Realtime swap is a Phase 2 polish.

## Public surface
- `<MessagesBell variant="sidebar" | "mobile-tab" | "topbar">` — chrome slot. Polls `/me/conversations/unread-count` every 30s and renders a red dot when `count > 0`. NO number on screen ever (CLAUDE.md §1 sentence-form rule).
- `<ConversationsList initial>` — body of `/app/messages`. Renders one row per conversation: avatar (other participant) + name + last-message preview + relative time + unread dot. Empty state nudges towards opening a profile and clicking "Message".
- `<MessageThread conversation viewerId initial>` — body of `/app/messages/[id]`. Header with the other participant's avatar+name (clickable to their profile), reverse-chronological message list (newest at bottom), and a textarea composer with Send button.
- `<MessageButton otherId>` — small CTA for the profile-view action row. POSTs `/conversations` and routes to `/app/messages/{id}`.

Consumed by:
- `frontend/features/app/Sidebar.tsx` — desktop sidebar `<MessagesBell variant="sidebar">`.
- `frontend/features/app/TopBar.tsx` — mobile top-bar `<MessagesBell variant="topbar">`.
- `frontend/features/profile/profile-view.tsx` — `<MessageButton>` in the public-profile action row, alongside `<FollowButton>`.
- `frontend/app/app/(shell)/messages/page.tsx` — the conversations list page.
- `frontend/app/app/(shell)/messages/[id]/page.tsx` — the thread page.

## UX rules

- **Reverse-chronological render.** Backend returns newest-first (paginated); the thread reverses for render so the newest message lands at the bottom (Messenger idiom). "Load older messages" pulls the next page (older = higher offset).
- **Optimistic send.** A `tmp-{ts}` row appears in the list immediately on send; the server response replaces it. On failure the row is rolled back and the draft is restored.
- **Enter sends, Shift+Enter newlines.** The textarea auto-grows up to ~160 px, then scrolls internally.
- **Mark-on-read is server-side.** Opening a thread implicitly flips every unread message from the other party (the GET endpoint has this side effect). The bell-dot drops on the next poll.
- **Polling**: thread = 5s (only when the tab is focused), bell = 30s. Both swap to Supabase Realtime in Phase 2 — see hand-off below.
- **Bubble visuals.** Own = right-aligned, teal background (`bg-primary`), navy text. Other = left-aligned, surface background, default text. Same-sender groups skip the avatar after the first row to avoid the "avatar comb".
- **Empty conversation copy.** "Pas encore de message. Lance la conversation !" — same line in both the conversations list preview and inside the thread.

## Dependencies
- `@/components/ui/Avatar` for both list rows and thread bubbles.
- `@/lib/api/client` — `listConversations`, `unreadMessagesCount`, `createConversation`, `listMessages`, `sendMessage`.
- `@/types/api` — `Conversation`, `Message`, `Page<T>`, `UnreadMessagesCount`, `AuthorMini`.
- `lucide-react` icons: `Mail`, `MessageCircle`, `Send`, `ChevronLeft`.
- `next/navigation` — `useRouter` (for the Message button) + `notFound` (server pages).

## Conventions / gotchas
- **No numbers in copy.** Sentence-form rule. The bell renders a dot; nothing else mentions a count. If a future contributor adds "5 nouveaux", revert it.
- **Mobile entry point is the TOP bar, not the bottom tab.** The bottom-tab bar is locked at 4 slots per owner decision. The `variant="mobile-tab"` slot exists in `<MessagesBell>` but is intentionally unused — wired for the day the slot count expands.
- **Profile "Message" button is now real.** It calls `<MessageButton>` which idempotently opens-or-creates the conversation. Clicking from the same profile twice yields the same thread (deduped by the unique-pair index on the server).
- **Self-DM is impossible.** The button is rendered only on `isOwn === false` branches; the backend returns 400 on self-DM as a second guarantee.
- **The thread page list-conversations round-trip** is the v1 way to hydrate `other_participant` without a dedicated `GET /conversations/{id}` endpoint. If conversations-per-user grows beyond ~50 the page will need a real endpoint; today the list is paginated at 50 which covers the typical teacher.
- **Optimistic temp rows use an id prefix of `tmp-`** so the merge function can distinguish them from real server rows during polling. Don't generate temp ids that could collide with real UUIDs.
- **The `Avatar` fallback gradient seeds on profile id.** A temp message uses the viewer's id from the page's `me` prop — the right-aligned bubble doesn't render an avatar anyway, so the visual is correct regardless.
- **Mark-on-read fires server-side every GET.** A second poll won't double-flip (no-op when nothing is unread). Don't add a client-side `POST .../read` — there isn't one.

## Hand-off

- **Phase 2 — Supabase Realtime.** Replace both polling intervals with channel subscriptions:
  - Bell: subscribe to `INSERT` on `public.messages` filtered to "rows where I'm the recipient" (use a participants join — or denormalize a `recipient_id` if Realtime can't express the subquery).
  - Thread: subscribe to `INSERT`/`UPDATE` on `public.messages` filtered by `conversation_id`. UPDATE covers `read_at` flips from the other side ("Lu" badge updates live).
- **Phase 2 — typing indicators.** Use Realtime Presence keyed by `conversation_id`. No schema change.
- **Phase 2 — attachments.** Mirror `post_attachments` shape; add an `<AttachmentStrip>` inside the bubble.
- **Phase 2 — message reactions / deletion.** Out of v1 scope. Reactions would reuse the `likes` table shape; deletion would soft-delete by flipping `body` to a tombstone string (cheap, preserves the thread).
- **Phase 2 — group chats.** Schema migration discussed in the backend module README — non-trivial but the API surface (`other_participant` → `participants[]`) is mostly absorbable.
