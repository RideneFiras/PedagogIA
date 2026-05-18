# Feature — Admin

## Purpose
Phase 2.C — admin panel UI. Backs `/app/admin` (users dashboard) and `/app/admin/users/[id]` (single-user detail + AI credit top-up). View-only by design except for the credit grant action — owner-confirmed v1 scope.

## Public surface
- `<AdminMobileGate>` — wraps admin routes. On viewports `< lg` (1024 px), renders a centered "Cette section est optimisée pour grand écran." message instead of the children. Server component; no client JS for the gate itself.
- `<AdminUsersTable initialQuery>` — client component. Debounced search (300 ms), URL-sync via `?q=`, "Voir plus" pagination (20 / page), loading skeleton, empty state, error banner.
- `<CreditTopUpForm userId initialCredits>` — client component. Optimistic credit bump (rolls back on error), inline success banner, bounded 1..100.

## Data
- `AdminUser` (mirror of backend `AdminUserOut`) — profile fields + `post_count`, `last_post_at`, `last_active`. Defined in `frontend/types/api.ts`.
- `CreditTopUpResponse` (mirror of backend) — `{ user_id, credits_remaining, granted_by, granted_at }`.

API wrappers in `lib/api/client.ts`:
- `listAdminUsers({ q?, limit?, offset? })` → `Page<AdminUser>`
- `getAdminUser(userId)` → `AdminUser` (used server-side via `apiServer` on the detail page, not from these wrappers)
- `topUpCredits(userId, amount)` → `CreditTopUpResponse`

## Dependencies
- `@/lib/api/client` — `listAdminUsers`, `topUpCredits`, `ApiError`.
- `@/lib/api/server` — `apiServer` on the detail page for parallel-fetch of `AdminUser` + `Profile` + posts + reference.
- `@/components/ui/Avatar` — single source of truth for avatar rendering.
- `@/features/app/Sidebar` — the "Administration" entry is rendered there (conditional on `viewer.is_admin`); routes here.
- Lucide icons: `Search`, `ShieldCheck`, `Sparkles`, `Plus`, `Check`, `X`, `Monitor`, `ArrowLeft`, `BookOpen`, `MapPin`, `ExternalLink`, `Users`.

## Routing
- `/app/admin` — users list. Server layout at `app/app/(shell)/admin/layout.tsx` does the admin gate (redirects to `/app` if `viewer.is_admin === false`).
- `/app/admin/users/[id]` — user detail + top-up form.

## Conventions / gotchas
- **Desktop-only.** Owner decision: below `lg` (1024 px) we surface a friendly explainer instead of the actual content. Do NOT spend effort re-laying-out the users table for mobile in v1.
- **Two gates, defense in depth.** The server layout redirects non-admins to `/app`; the backend `require_admin` dep 403s anyone who URL-types past the redirect. Sidebar hiding is a polite UX affordance, not a security boundary.
- **Optimistic credit bump.** `<CreditTopUpForm>` bumps the displayed counter the moment the admin clicks; rolls back on error. The banner stays visible on success so the admin gets confirmation without a toast system.
- **Amount bounds (1..100) live in three places.** Backend Pydantic schema, the `admin_credit_grants.amount` CHECK constraint, and the `min`/`max` props on the number input. Same number everywhere.
- **No suspend / delete / role-edit affordance in v1.** When v1.1 adds those, they live here too — same gate, same layout, same patterns.
- **Recent posts uses an inline mini-card**, not `<PostCard>`. The full card carries reactions / bookmarks / 3-dot menus that don't belong on an admin surface. If a deeper inspector is ever needed, click through to `/app/posts/[id]`.
- **`/api/profiles/{id}` is fetched alongside `/admin/users/{id}` on the detail page** because the admin endpoint doesn't surface `followers_count` / `following_count`. Could be folded into a single admin-specific endpoint in v1.1 if this becomes a hot surface.
