# Feature — People

## Purpose
Discovery + social-graph surfaces. Houses the people-finder page (`/app/enseignants`) and the shared row card used by every list of teachers — search results, follower lists, following lists. The follow-toggle button itself lives one folder up under `components/ui/FollowButton.tsx` so it can be reused on profile heroes and post cards without dragging the discovery surface with it.

## Public surface
- `<EnseignantsPage initialPage reference viewerId>` — `/app/enseignants` entry. Search bar (debounced 300 ms), subject chip row, niveau + région `<Select>`s, results list with `<ProfileCard>` rows, "Afficher plus" pagination, three empty states (no results / no filter match / no query). URL state via `?q=&subject=&level=&region=`.
- `<ProfileCard profile reference viewerId onFollowChange?>` — single teacher card row. Avatar + name + school + region + first three subject chips + `<FollowButton size="sm">`. Used by every list. The whole card links to `/app/profile/{id}` (avatar + name both clickable); the follow button doesn't bubble.
- `<FollowEdgeList mode profileId reference viewerId initialPage>` — used by `/app/profile/[id]/followers` and `/app/profile/[id]/following`. Consumes `Page<FollowEdge>` (one row per follow edge) and lifts each edge's `author` into a `ProfileCard`. Handles its own "load more" pagination.

## Data
- Consumes `GET /profiles?q=&subject=&level=&region=&school=&limit=&offset=` (people-search — Phase 1.5.E) for the search page.
- Consumes `GET /profiles/{id}/followers` and `/following` for the edge lists.
- Renders `<FollowButton>` which hits `POST/DELETE /profiles/{id}/follow`.
- `ProfileCard` only needs `Profile.id`, `full_name`, `school`, `region`, `avatar_url`, `subjects[]`, `following`, `followers_count` from the profile — the rest is ignored.

## Dependencies
- `@/components/ui/FollowButton` — the shared follow toggle.
- `@/components/ui/Avatar` — uploaded photo + initials/gradient fallback.
- `@/components/ui/Select` — niveau / région dropdowns.
- `@/features/feed/load-more-button` — reused pagination button (same visual as the feed).
- `@/lib/api/client` `api()` — debounced refetch + load-more.
- `next/navigation` (`useRouter`, `usePathname`, `useSearchParams`) for URL state.
- `framer-motion` — staggered card reveal.
- `lucide-react` — `Search`, `SearchX`, `Users`, `MapPin`, `Loader2`.

## Conventions / gotchas
- **The search page hits the `/profiles` people-search endpoint** which lives under the `profiles` module on the backend (NOT under `follows`). Route order on the backend must keep `GET /profiles` before `GET /profiles/{id}` — see `backend/app/modules/profiles/README.md`.
- **`FollowEdgeList` doesn't know the viewer's full follow set.** Each row's `following` defaults to `false`, and the `<FollowButton>` discovers the truth on first click via the toggle endpoint. Acceptable because the follower/following pages are secondary surfaces; the primary place to manage follows is the profile hero or `/app/enseignants`. If we ever need the row state to be accurate at load time, fold a "viewer's `following_ids`" payload into the API response and seed each `<FollowButton>` from it.
- **Page size is 20**, matches the backend's default. Change in both places.
- **Empty `q` is illegal at the API**. `<EnseignantsPage>` only sets `?q=` when the trimmed value is non-empty — passing an empty string returns 422 (deliberate, mirrors `/posts?q=`).
- **Single `fetchSeq` ref guards stale responses** when filters / search change rapidly — same pattern as `feed-page.tsx`.
- **Follow toggle reconciliation**: `<EnseignantsPage>` patches the visible card row when `<FollowButton>` reports a change via `onChange`, so the `followers_count` stat on the card updates immediately without a refetch.
- Do not import these components on the marketing landing — they pull the Supabase browser client through `api()`.
