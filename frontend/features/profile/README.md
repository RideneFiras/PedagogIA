# Feature — Profile

## Purpose
Profile view and edit screens. Drives the onboarding form for first-time teachers AND the "Modifier mon profil" flow for returning users.

## Setup — owner action required (one-off, per environment)

Avatar upload (Phase 1.5.B) depends on a Supabase Storage bucket that **cannot be provisioned from code**. Before avatars work in any environment (local, prod):

1. Supabase dashboard → **Storage → New bucket**
   - Name: `avatars`
   - **Public bucket: ON** — RLS still applies; "public" only means anonymous READ is allowed. We rely on that so post cards can render avatars without a signed-URL round trip.
2. SQL Editor → New query → paste `backend/migrations/0003_avatar_storage_policies.sql` → Run. Idempotent — safe to re-run. The policies restrict INSERT / UPDATE / DELETE to `auth.uid()/…` so users can only write inside their own folder.

If the bucket / policies are missing, `<AvatarUpload>` will surface a French inline error and the gradient + initials fallback continues to render everywhere (no breakage).

## Public surface
- `<OnboardingForm reference={ReferenceData}>` — used at `/app/onboarding` (POST `/profiles`). Uses `<Select>` for gouvernorat (replaces native `<select>`), `chip-select`/`chip-active` for subjects + levels, and `<FieldError>` + `<FormSummary>` + `useFieldErrors` for validation feedback. Standalone layout (no AppShell) — ships its own minimal centered brand header. Errors clear live as fields become valid; `<FormSummary>` only appears after a submit attempt.
- `<ProfileView profile viewer reference posts postsCount?>` — used at `/app/profile` and `/app/profile/[id]`. Handles both **own** (when `profile.id === viewer.id`) and **public** viewing in one component (`isOwn` derived internally). Banner + avatar + name/school + actions hero, **stats row** (post count, "Membre depuis {month} {year}", subject count), then Publications / À propos / **Mes ressources** tabs (the third tab is own-profile-only — Phase 1.5.H). Public-view shows the wired **Suivre** (`<FollowButton>`, Phase 1.5.E) + wired **Message** (`<MessageButton>`, Phase 1.5.I) actions.
- `<ProfileEditForm profile reference>` — used at `/app/profile/edit` (PATCH `/profiles/me`). Canonical complete profile form: **photo de profil** (via `<AvatarUpload>`, auto-saved on upload), name, school, region (custom `<Select>`), subjects, **levels**, bio. Validation via `useFieldErrors` + inline `<FieldError>` + top-of-form `<FormSummary>` (only after first submit attempt). Inline success banner ("Profil mis à jour.") auto-dismisses after 2.4s; **no redirect** so the user can keep editing. Footer link "Voir mon profil public" opens `/app/profile/{id}` in a new tab.

## Components
- `onboarding-form.tsx` — first-time setup (rebuilt 2026-05-15 per FINDINGS §3)
- `profile-view.tsx` — read-only view; banner + avatar hero, then tabbed Publications / À propos; renders the author's `PostCard`s using the existing feed component
- `profile-edit-form.tsx` — canonical "complete" profile editor (rebuilt 2026-05-15 per FINDINGS §6)

## Related routes (Phase 1.5.E)
- `/app/profile/{id}/followers` — paged list of who follows this profile. Uses `<FollowEdgeList mode="followers">` from `@/features/people/profile-list`.
- `/app/profile/{id}/following` — paged list of who this profile follows. Uses `<FollowEdgeList mode="following">`.

## Dependencies
- `@/lib/api/client` for browser writes (`POST` / `PATCH`)
- `@/components/ui/Select` — custom dark-themed dropdown (used for `region` in onboarding AND profile-edit)
- `@/components/ui/FieldError` — inline `<FieldError>` + top-of-form `<FormSummary>`
- `@/components/ui/Avatar` — renders `profile.avatar_url` photo with gradient + initials fallback (used in the hero, every post card, etc.)
- `@/components/ui/AvatarUpload` — direct-to-Supabase Storage upload (Phase 1.5.B). Profile edit calls `PATCH /profiles/me` with the returned URL on success, immediately — does NOT wait for the user to click "Enregistrer".
- `@/hooks/useFieldErrors` — typed form-error state with live `clear` / `setError` helpers
- `@/features/posts/post-card` for "Publications" — same component, same hover-lift, same like behavior
- `@/lib/utils/avatar` — `initials()` + `avatarGradient(seed)` for the per-user hero banner gradient (seed = user id) and `<Avatar>` fallback
- Supabase Storage bucket `avatars` (public bucket + per-folder write RLS, see Setup below) — provisioned out-of-band by the owner; policies in `backend/migrations/0003_avatar_storage_policies.sql`
- Reference data resolved via `apiServer` in the parent server pages

## Conventions / gotchas
- **One view component, two modes.** `ProfileView` derives `isOwn` internally from `profile.id === viewer.id`. Own view shows "Modifier mon profil" → `/app/profile/edit`. Public view shows a wired `<FollowButton>` (Phase 1.5.E) + a wired `<MessageButton>` (Phase 1.5.I) that idempotently opens-or-creates a 1-to-1 conversation and navigates to `/app/messages/{id}`. The follow button hides itself when `profileId === viewer.id` (defense in depth on top of the `isOwn` branch); the message button is only rendered in the public branch.
- **Followers / following counts are clickable.** The hero stats row surfaces `{N} abonnés · {N} abonnements` as `<Link>`s to `/app/profile/{id}/followers` and `/following`. `followers_count` lives in local state so the FollowButton's `onChange` ticks it without a refetch; `following_count` is read-only here (it would only mutate if the *viewed* profile follows / unfollows someone, which can't happen from this surface).
- **Own vs. public copy swaps.** Hero actions, "Publications de {FirstName}" SR label, "Mes matières" → "Matières enseignées", "Mes niveaux" → "Niveaux enseignés", empty-publications copy ("Tu n'as encore rien publié. Lance-toi !" with a CTA to the composer / "{Name} n'a encore rien publié."), empty-bio behaviour (helper line on own, hidden on public). One file, two callers — touch carefully.
- **Tabs.** `Publications` (default) + `À propos` + `Mes ressources` (own-profile only, Phase 1.5.H). Tab buttons are ≥ 44 px tall with a teal underline + teal text on the active tab; full-width 50/50 split on mobile (auto-flexes to thirds when the third tab is present). Pure client state (`useState`) — no URL routing in v1. À propos panel shows bio → subjects + levels (chip-display) → school + gouvernorat (definition list). **Mes ressources** panel lazy-fetches `GET /me/bookmarks` (20 per page) the first time it activates (a `useRef` flag gates the initial load so reopening the tab doesn't re-fetch), renders each bookmark as a full `<PostCard>` via `onBookmarkedPostUpdated` (which silently drops a row when the viewer un-bookmarks from the card), surfaces "Voir plus" pagination (Facebook idiom, not infinite scroll), and shows an empty-state with a `Bookmark` icon plus the copy "Aucune ressource enregistrée. Marque les publications utiles avec le marque-page pour les retrouver ici." The tab is gated on `isOwn` because the bookmarks list is private (server-side `auth.uid()` binding) — hiding the tab on public profiles keeps the rhythm clean.
- **Banner gradient — same seed, rotated angle.** The hero banner uses `bannerGradient(profile.id)` (local helper) which calls `avatarGradient` and replaces the `135deg` sweep with `100deg` plus a navy depth-stop, so the banner and the overlapping avatar share the user's color identity but don't read as the exact same swatch. Banner is `100px` on mobile / `160px` desktop.
- **Avatar size + ring.** `80 × 80` on mobile, `96 × 96` on desktop. The avatar has a `ring-4 ring-bg` so it carves a clean shape against the banner (Facebook pattern). Renders via `<Avatar profile={profile}>` — uploaded `avatar_url` wins, gradient + initials stays as fallback.
- **Avatar upload (edit form).** `<AvatarUpload>` sits at the top of `<ProfileEditForm>`. On a successful upload it `PATCH`es `/profiles/me` immediately with the new `avatar_url` (Facebook pattern — photo update is its own commit). The same success banner is reused for both photo updates and the full-form save.
- **Chip variants — semantics over decoration.** `chip-display` (read-only, no hover/cursor — used in the À propos panel for subjects + levels). `chip-select` (cursor + focus ring) with `chip-active` when picked — used on the edit form for subjects + levels. Never reuse the bare `.chip` shape; intent should be self-documenting.
- **Subject chips are decorative in the view.** Public-profile + subject filtering (clicking a chip to filter feed) is flagged in FINDINGS §6 🔴 but requires per-author + per-subject combo filtering on the feed — deferred to Phase 1.5. Keep chips as `chip-display` (no cursor).
- **Subjects vs. levels rendering.** Both are rendered as `chip-display` in the À propos panel. They're distinguished by **order** (subjects first, then levels) and **labels** that swap based on `isOwn` — NOT by chip styling difference.
- **Edit form success state — inline banner, no redirect.** After a successful `PATCH /profiles/me`, an inline `motion` banner ("Profil mis à jour.") fades in, calls `router.refresh()` so the public view sees fresh data, and auto-dismisses after 2.4 s. The user stays on the edit form so they can keep tweaking. Do NOT redirect.
- **Edit form action row.** Primary "Enregistrer" + secondary "Annuler" (`btn-outline`) — full-width stacked on mobile (`flex-col-reverse`), right-aligned equal-weight on desktop. Both ≥ 48 px tall. The "Voir mon profil public" link sits below as a tertiary text link, opens `/app/profile/{my-id}` in a new tab (`target="_blank"`) so an unsaved draft isn't lost.
- **Edit form layout.** `max-w-[520px] mx-auto` (matches onboarding for family feel), `pb-24` mobile / `pb-20` desktop so the submit row clears the AppShell's mobile bottom tab bar (~64 px).
- Subjects are presented as a **flat deduplicated list** with stage tooltips (a teacher might teach Arabe in primaire AND collège — same `arabe` id either way). Scope is deliberately broad (primaire + collège + lycée subjects) — don't trim.
- `levels` is the same multi-select chip pattern as `subjects` (optional, no `*`) — ids resolved against `reference.levels`.
- **Post count is cheap.** Plumbed straight from `Page<Post>.total` returned by `GET /posts?author_id=…` (already in the response) → `postsCount` prop. No extra request.
- **Chip-select pattern**: toggleable chips use `chip chip-select` and add `chip-active` when picked (NOT plain `.chip` — that variant has no cursor/focus affordance). Always pair with `aria-pressed` on the button.
- **Validation pattern**: errors live in `useFieldErrors`, render inline via `<FieldError id={\`${field}-error\`}>` under each input, and wire `aria-invalid` + `aria-describedby` on the control. Errors clear immediately when the field becomes valid (e.g., name ≥ 2 chars, ≥ 1 subject). `<FormSummary>` only renders once there is at least one error to show; server errors are merged into the same summary so the user sees one consolidated list.
- Empty `school` / `region` / `bio` must be sent as `null` (not `""`) so the backend treats them as unset.
- `ProfileView` keeps its own `useState` for posts so likes update optimistically on this page too — don't drop that.
- Onboarding lives outside the AppShell (the user has no profile yet) — that's why it ships its own minimal header. Don't add the sidebar here.
