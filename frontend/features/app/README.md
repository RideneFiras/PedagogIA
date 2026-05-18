# Feature — App Shell

## Purpose
Authenticated app chrome: 3-column desktop layout (sidebar · main · right-rail) and mobile top-bar + bottom-tab-bar layout. Houses every page in `app/app/(shell)/`.

## Public surface
- `<AppShell profile={Profile}>{children}</AppShell>` — wraps every page inside `app/app/(shell)/`. Consumed only by `app/app/(shell)/layout.tsx`.
- `<Sidebar />` — desktop left column (≥1024 px). Logo, primary nav (**Fil · Enseignants · Messagerie · Notifs · Profil**), AI placeholder, **Inviter un collègue** (opens the shared `<InviteColleagueButton>` modal — wave-3 growth lever), **Brouillons** (link to `/app/drafts` — Phase 1.5.J private drafts list), Aide, user menu.
- `<TopBar />` — mobile-only sticky header (<1024 px). Logo on the left; right cluster = `<MessagesBell variant="topbar">` + notifications bell. No hamburger. On **deep routes** (post detail, profile/[id], profile/edit, messages/[id], drafts, enseignants, notifications) a `ChevronLeft` "Retour" button renders to the left of the logo and triggers `router.back()`. Root routes (Fil, own profile, settings) keep the logo alone. The browser back gesture is NOT intercepted — this is purely an affordance for users who haven't learned the gesture.
- `<BottomTabBar />` — mobile-only fixed tab bar (<1024 px). **4 slots locked**: Fil · Enseignants · Notifs · Profil. Messages is intentionally NOT here — accessed via the top-bar `<MessagesBell>` on mobile (owner decision: bottom-tab slot count is fixed at 4).
- `<UserMenu />` — sidebar-foot user pill with a click-to-open dropdown containing "Se déconnecter".

## Layout contract

### Desktop (≥ 1024 px)
```
┌───────────┬─────────────────────────────┬──────────────┐
│ Sidebar   │ Center (max 720 px)         │ Right-rail   │
│ 260 px    │ — page {children}           │ 320 px slot  │
│ sticky    │                             │ (RESERVED)   │
└───────────┴─────────────────────────────┴──────────────┘
```

### Mobile (< 1024 px)
```
┌──────────────────────────────────┐
│ TopBar (sticky, 56 px)           │
├──────────────────────────────────┤
│ Center — {children}              │
│ (pt-14 pb-20 px-4)               │
├──────────────────────────────────┤
│ BottomTabBar (fixed, 64 px)      │
└──────────────────────────────────┘
```

## Right-rail slot mechanism
The right column is rendered as an empty `<aside data-rail-slot="reserved" aria-label="Volet contextuel">` inside the shell. Wave 2 leaf agents will populate it per-page. Recommended path when wiring it up: lift the rail content via a small React Context (e.g., `RailSlotProvider` / `useSetRail()`) — simpler than parallel routes and keeps the layout untouched. **Do NOT ship rail content from this folder.**

## Navigation contract
- Desktop sidebar primary nav: **Fil** · **Enseignants** · **Messagerie** · **Notifs** · **Profil** (5 items).
- Mobile bottom-tab bar (4 slots locked): **Fil** · **Enseignants** · **Notifs** · **Profil**. **Messagerie does NOT live in the bottom tab** — the slot count is fixed per owner decision. On mobile, Messages is reachable via the top-bar `<MessagesBell>` icon.
- **Fil**, **Enseignants** (Phase 1.5.E), **Messagerie** (Phase 1.5.I — live), **Notifs** (Phase 1.5.F — live), and **Profil** are all live.
- **Notifs** is rendered by `<NotificationsBell>` from `@/features/notifications/NotificationsBell` (sidebar + mobile-tab variants). It polls `/me/notifications/unread-count` every 30s and shows a red dot indicator — never a number, per CLAUDE.md §1 sentence-form rule. The top-bar bell (mobile-only) mirrors the same polling shape inline so a hidden bottom bar doesn't lose the surface. Active state when `pathname.startsWith("/app/notifications")`. The Fil active rule excludes that prefix too.
- **Messagerie** is rendered by `<MessagesBell>` from `@/features/messages/MessagesBell` (sidebar + topbar + mobile-tab variants). Same polling shape (30s + on-focus), same dot indicator, lucide `Mail` icon. Routes to `/app/messages`. Active when `pathname.startsWith("/app/messages")`. The Fil active rule excludes that prefix too.
- **Enseignants** routes to `/app/enseignants` (the people-finder). Active when `pathname.startsWith("/app/enseignants")`. The Fil active rule excludes that prefix so the two never both highlight.
- AI placeholder: a disabled **Smart Prep** item in the sidebar only (per FINDINGS §9 / owner direction). Tooltip explains "Bientôt disponible".
- **Administration** (Phase 2.C): a sidebar entry below "Brouillons" that renders **only when `viewer.is_admin === true`**. Lucide `ShieldCheck` icon. Routes to `/app/admin`. Hidden completely otherwise — never shown as disabled. The hide is a polite affordance; the actual gate lives in `app/app/(shell)/admin/layout.tsx` (server-side redirect) and in the backend `require_admin` dependency.
- Aide → `/app/help` (placeholder page). Sidebar only.

## Active state
- Desktop sidebar: filled `bg-surface-2` + 2 px teal left-border accent + teal icon.
- Mobile tab bar: teal icon + teal label + slightly thicker stroke (2.2 vs 1.8).

## Dependencies
- `@/features/auth/signin` for `signOut()`.
- `@/lib/utils/avatar` for `initials()` + `avatarGradient()`.
- `@/components/ui/InviteColleagueModal` — `<InviteColleagueButton>` reused as the sidebar "Inviter un collègue" trigger.
- `lucide-react` icons: `Newspaper`, `Users`, `Bell`, `Mail`, `User`, `Sparkles`, `HelpCircle`, `UserPlus`, `BookmarkPlus`, `LogOut`, `ChevronDown`.
- Typography classes from `globals.css`: `.text-h1` for page titles inside `{children}`.

## Conventions / gotchas
- The shell is consumed **only** by `app/app/(shell)/layout.tsx`. Don't import `AppShell` from page files.
- Mobile breakpoint is **`lg` (1024 px)**, not `md` (768 px). Tablets land on the mobile layout — intentional given 80 % phone traffic + the cleanliness of the simpler tab-bar UX on smaller viewports.
- The mobile main pane has `pt-14` (TopBar height) and `pb-20` (BottomTabBar height) — adjust both if either bar height changes.
- "Se déconnecter" is **inside** the user-menu dropdown, not a standalone button (FINDINGS §4: don't show destructive actions always-visible).
- Logo uses `priority` and is rendered at full opacity. Previous opacity dimming made it look broken (FINDINGS §4).
- No hamburger on mobile — primary nav lives in the bottom tab bar. Don't re-add it.
- No FAB **in the shell**. Composer entry lives inside the feed page. Note: Phase 1.5.K adds a `<ComposerFab>` inside `features/feed/` that floats above the bottom tab bar **only on the Fil**, **only on mobile**, **only when the composer card is scrolled out of view** (IntersectionObserver gated). It's not a shell-level FAB and does not contradict the 4-slot bar decision (FINDINGS §7).
- All TopBar icon buttons (back, bells) are sized 44 × 44 px (`w-11 h-11`) to satisfy the ≥ 44 px tap-target rule (CLAUDE.md §1).
- Existing page bodies under `(shell)/` are NOT touched by the shell — they render unchanged inside `{children}`.
