# Feature — Profile

## Purpose
Profile view and edit screens. Drives the onboarding form for first-time teachers AND the "Modifier mon profil" flow for returning users.

## Public surface
- `<OnboardingForm reference={ReferenceData}>` — used at `/app/onboarding` (POST `/profiles`). Uses `<Select>` for gouvernorat (replaces native `<select>`), `chip-select`/`chip-active` for subjects + levels, and `<FieldError>` + `<FormSummary>` + `useFieldErrors` for validation feedback. Standalone layout (no AppShell) — ships its own minimal centered brand header. Errors clear live as fields become valid; `<FormSummary>` only appears after a submit attempt.
- `<ProfileView profile viewer reference posts postsCount?>` — used at `/app/profile` and `/app/profile/[id]`. Handles both **own** (when `profile.id === viewer.id`) and **public** viewing in one component (`isOwn` derived internally). Banner + avatar + name/school + actions hero, **stats row** (post count, "Membre depuis {month} {year}", subject count), then Publications / À propos tabs. Public-view shows disabled **Suivre + Message** stubs (Phase 1.5).
- `<ProfileEditForm profile reference>` — used at `/app/profile/edit` (PATCH `/profiles/me`). Canonical complete profile form: name, school, region (custom `<Select>`), subjects, **levels**, bio. Validation via `useFieldErrors` + inline `<FieldError>` + top-of-form `<FormSummary>` (only after first submit attempt). Inline success banner ("Profil mis à jour.") auto-dismisses after 2.4s; **no redirect** so the user can keep editing. Footer link "Voir mon profil public" opens `/app/profile/{id}` in a new tab.

## Components
- `onboarding-form.tsx` — first-time setup (rebuilt 2026-05-15 per FINDINGS §3)
- `profile-view.tsx` — read-only view; banner + avatar hero, then tabbed Publications / À propos; renders the author's `PostCard`s using the existing feed component
- `profile-edit-form.tsx` — canonical "complete" profile editor (rebuilt 2026-05-15 per FINDINGS §6)

## Dependencies
- `@/lib/api/client` for browser writes (`POST` / `PATCH`)
- `@/components/ui/Select` — custom dark-themed dropdown (used for `region` in onboarding AND profile-edit)
- `@/components/ui/FieldError` — inline `<FieldError>` + top-of-form `<FormSummary>`
- `@/hooks/useFieldErrors` — typed form-error state with live `clear` / `setError` helpers
- `@/features/posts/post-card` for "Publications" — same component, same hover-lift, same like behavior
- `@/lib/utils/avatar` — `initials()` + `avatarGradient(seed)` for placeholder avatars AND the per-user hero banner gradient (seed = user id)
- Reference data resolved via `apiServer` in the parent server pages

## Conventions / gotchas
- **One view component, two modes.** `ProfileView` derives `isOwn` internally from `profile.id === viewer.id`. Own view shows "Modifier mon profil" → `/app/profile/edit`. Public view shows **two disabled stubs** — "Suivre" (`UserPlus`) + "Message" (`MessageCircle`) — both with `title="Bientôt disponible"`. Real follow/messaging lands in Phase 1.5 — do NOT wire backend. The stubs are staked out now so layout doesn't shift later.
- **Own vs. public copy swaps.** Hero actions, "Publications de {FirstName}" SR label, "Mes matières" → "Matières enseignées", "Mes niveaux" → "Niveaux enseignés", empty-publications copy ("Tu n'as encore rien publié. Lance-toi !" with a CTA to the composer / "{Name} n'a encore rien publié."), empty-bio behaviour (helper line on own, hidden on public). One file, two callers — touch carefully.
- **Tabs.** `Publications` (default) + `À propos`. Tab buttons are ≥ 44 px tall with a teal underline + teal text on the active tab; full-width 50/50 split on mobile. Pure client state (`useState`) — no URL routing in v1. À propos panel shows bio → subjects + levels (chip-display) → school + gouvernorat (definition list).
- **Banner gradient — same seed, rotated angle.** The hero banner uses `bannerGradient(profile.id)` (local helper) which calls `avatarGradient` and replaces the `135deg` sweep with `100deg` plus a navy depth-stop, so the banner and the overlapping avatar share the user's color identity but don't read as the exact same swatch. Banner is `100px` on mobile / `160px` desktop.
- **Avatar size + ring.** `80 × 80` on mobile, `96 × 96` on desktop. The avatar has a `ring-4 ring-bg` so it carves a clean shape against the banner (Facebook pattern). Phase 1.5.B drops the real photo here; the gradient + initials stays as fallback. **No avatar upload affordance in edit form** — explicitly deferred to 1.5.B per FINDINGS §6 scope.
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
