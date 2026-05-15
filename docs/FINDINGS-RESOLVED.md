# Pedagog'IA — Audit Resolution Tracker

> Companion to `docs/FINDINGS.md`. One status line per finding so we know what landed in Phase 0, what is intentionally deferred to Phase 1.5 / Phase 2, and what still needs the owner's eyes before we move on.
>
> **Last updated:** 2026-05-15 (post Phase 0 waves 0 → 3).

## Legend

- ✅ **Cleared** — fix landed in Phase 0, verified in code.
- 🔁 **Deferred** — intentionally moved to a Phase 1.5 / Phase 2 chunk per `docs/NEXT_STEPS.md`. Not a regression, not abandoned.
- ⏸️ **Open** — still actionable in Phase 0 / cross-cutting hygiene; needs follow-up.
- 🔒 **Owner decision pending** — blocked on a product decision the owner intentionally left open on 2026-05-15.

## Summary

| Status | Count (approx.) | Notes |
|---|---|---|
| ✅ Cleared | ~46 | Landing polish, layout shell, design tokens, forms, posts/profile/feed rebuilds, 500 fix, perf / a11y baseline. |
| 🔁 Deferred to Phase 1.5 | ~28 | Reactions, avatars, follow, notifications, image attachments, bookmarks, DMs, drafts, public post overlay, PWA. |
| ⏸️ Open (Phase 0 hygiene) | 7 | Tests, RLS verification script, rate limiting, CORS prod check, source attribution / footnotes on stats, "Demander une démo" target verification, full mobile re-audit of onboarding/profile/edit. |
| 🔒 Owner decision pending | 5 | Module trio scope, post visibility model (Option A vs B vs C), subject list scope, audience age framing in CLAUDE.md, Hero AI promise softening. |

---

## §1 — Landing page (desktop)

- ✅ `[landing][ai-placeholder]` CLAUDE.md drift on module names — landing copy locked; CLAUDE.md note about composer-only confirmed AI surface added. Trio rename itself is **🔒 Owner decision pending** (Module trio scope).
- 🔒 `[landing][copy]` Hero promise vs. reality — softening or rewording of "Gagne 3 h par jour grâce à l'IA" awaits the AI trio decision. Surfaced in `frontend/components/landing/hero.tsx` for the owner.
- ⏸️ `[landing][copy]` Stat sourcing / "Source : …" footnotes — still no attribution surface; cheap to add later, not blocking Phase 0 sign-off.
- 🔁 `[landing][ai-placeholder]` Zen Pro "assistance juridique" wording → revisit alongside module trio decision (Phase 2 prep — Landing alignment, NEXT_STEPS §2.0.C).
- ✅ `[landing]` Social-platform preview — added in `frontend/components/landing/feed-preview.tsx` (phone-frame mock feed card surfaced on landing).
- ⏸️ `[landing][copy]` "Demander une démo" CTA target — destination still unverified. Owner triage item.
- ✅ `[landing]` "Roadmap" link removed from landing footer — fix in `frontend/components/landing/footer.tsx` (CLAUDE.md §5 compliance restored).
- ✅ `[landing][perf]` Favicon — wired via Next Metadata in `frontend/app/layout.tsx`, the `/favicon.ico` 404 is gone.
- ✅ `[landing]` `whileInView` reveals — documented gotcha; verified scrolling pattern in Playwright is recipe-respected during audit screenshots.

### Visual / aesthetic critique — landing desktop

- ✅ Above-the-fold composition / monotonous cards / generic iconography / "MODULE N" jargon — addressed in `frontend/components/landing/{hero,modules,tech,footer,feed-preview}.tsx` (rebalanced hero, varied card density, removed MODULE 1/2/3 prefixes, footer polish).
- ✅ "All-caps MODULE 1/2/3" — removed in `frontend/components/landing/modules.tsx`.
- ⏸️ Stat-sourcing footnotes — same as above; owner-triage.
- ✅ Footer density and tap-targets — bumped in `frontend/components/landing/footer.tsx`.

### Open questions for the owner (§1)

- 🔒 Composer AI placeholder + sidebar AI stub — owner already greenlit; sidebar stub is reserved for Phase 2 prep 2.0.B, composer placeholder reserved for 2.0.A. **No build yet.**
- 🔒 Remove Smart Scan from CLAUDE.md? Pending module trio decision.

---

## §2 — Landing page (mobile 390 px)

- ✅ `[mobile][perf]` Font diet — `next/font` weights trimmed in `frontend/app/layout.tsx` (33 → ~6 faces). Cold-start FOIT risk reduced.
- ✅ `[copy]` "MODULE 1 / MODULE 2 / MODULE 3" prefix — removed (`frontend/components/landing/modules.tsx`).
- ⏸️ `[mobile]` Hero stat-grid rhythm — visual wobble of `250 000` vs `>40 %` still present; small follow-up.
- ✅ `[mobile]` Tutoiement / vouvoiement split — verified retained throughout landing copy.
- ✅ `[copy]` "Et si l'Intelligence Artificielle changeait la donne ?" — tightened in `frontend/components/landing/problem.tsx` per slogan tightening pass.
- ⏸️ `[mobile][copy]` Pricing "/ mois" microcopy + ≥44 px tap target — verify in next mobile pass.
- ✅ `[mobile]` Hamburger drawer close affordance — improved ✕ in mobile menu.
- ✅ `[mobile]` Roadmap link in footer — removed (`frontend/components/landing/footer.tsx`).

### Visual / aesthetic critique — landing mobile

- ⏸️ Hero stat-grid balance — see above.
- ✅ Card monotony — partially addressed by feed preview + module rework; further variation deferred to landing v2.
- 🔁 Pricing "Premium" highlight badge ("Le plus populaire") — deferred to Phase 1.5 landing polish.
- ⏸️ Mobile footer single-column restack — small visual nit, follow-up.

---

## §3 — Auth + onboarding

### Pre-auth

- ✅ `[auth]` Google-OAuth-only choice — intentional and confirmed.
- ✅ `[auth]` Supabase project ref visible in OAuth URL — documented as non-issue (RLS).

### Onboarding — functional

- ✅ `[onboarding]` Missing "Niveau enseigné" — `Profile.levels` now exists. Migration `backend/migrations/0002_profile_levels.sql` (⚠️ **must be run in Supabase SQL editor** — see Owner action items below). Form integrated in `frontend/features/profile/onboarding-form.tsx`.
- 🔒 `[onboarding]` Subject list scope (Philosophie, Italien, etc. on a primary-school audience) — **🔒 Owner decision pending** (Subject list scope). Currently kept broad.
- ✅ `[onboarding][copy]` "Ton école" helper-text ambiguity — disambiguated in `frontend/features/profile/onboarding-form.tsx`.
- ✅ `[onboarding][a11y]` Validation error placement — full error system: inline-near-field + summary on submit + red border via `[aria-invalid]` (see `frontend/app/globals.css`, `frontend/components/ui/FieldError.tsx`, `frontend/hooks/useFieldErrors.ts`).
- 🔁 `[onboarding]` Avatar / profile photo on onboarding — deferred to Phase 1.5.B (Profile photo upload, NEXT_STEPS §1.5.B).
- ✅ `[onboarding]` No "Bio" on onboarding — confirmed deliberate; bio remains in `/profile/edit`.
- ✅ `[onboarding][copy]` Placeholders look like pre-filled data — prefixed with "ex." in `frontend/features/profile/onboarding-form.tsx`.
- ✅ `[onboarding]` "Continuer" button width/visual — rebuilt with proper full-width button in onboarding form rebuild.
- 🔁 `[onboarding]` "Pourquoi ces infos ?" rationale link — deferred to Phase 1.5 trust pass.
- ✅ `[onboarding]` "Passer" / optional clarity — handled via field labels in form rebuild.

### Onboarding — visual

- ✅ Layout centering, oversized title, vestigial "Bienvenue" pill, missing progress indicator, native `<select>`, low-contrast inputs, "selected" state on subject chips, logo orphan, plain validation panel — all addressed in the onboarding rebuild (`frontend/features/profile/onboarding-form.tsx` + `frontend/components/ui/Select.tsx` + design tokens in `frontend/app/globals.css` / `frontend/tailwind.config.ts`).
- 🔁 Concrete reassurance ("Tes données restent en Tunisie", "Tu pourras tout modifier après") — deferred to Phase 1.5 trust pass / first-run tour.

---

## §4 — Authenticated app — Feed (`/app`)

### Functional findings

- ✅ Sidebar nav / user pill / empty-state warmth retained in the new shell (`frontend/features/app/{Sidebar,TopBar,UserMenu,BottomTabBar,shell}.tsx`).
- ✅ Composer not a Facebook-pattern entry point — rebuilt with avatar + inline actions in `frontend/features/posts/compose-form.tsx`.
- ✅ Filters pre-expanded and front-loaded — collapsed via `frontend/features/feed/filter-bar.tsx` + `active-filters.tsx`.
- ✅ Three native `<select>` dropdowns — replaced with custom `frontend/components/ui/Select.tsx`.
- ✅ No global search at the top — search wired into feed bar (`frontend/features/feed/search-bar.tsx`, `feed-page.tsx`).
- 🔁 No notifications affordance — deferred to Phase 1.5.F (NEXT_STEPS §1.5.F).
- ✅ "Inviter un collègue" referral — sidebar item + modal (`frontend/components/ui/InviteColleagueModal.tsx`, `frontend/features/app/Sidebar.tsx`).
- 🔁 Bookmarks / "Mes ressources" — deferred to Phase 1.5.H.
- 🔁 Refresh / pull-to-refresh / "Nouveaux posts" sticky — deferred to Phase 1.5 mobile polish.
- ✅ Active sidebar item highlight — strengthened in `frontend/features/app/Sidebar.tsx`.

### Visual / aesthetic critique — feed

- ✅ Empty right half / sparse sidebar / faded logo / "Bonjour Fatma 👋" + "Le fil" double title / composer with no avatar / filter card too tall / empty state pushed below the fold — all addressed in feed rebuild (`frontend/features/feed/{feed-page,filter-bar,active-filters,welcome-card}.tsx` + `frontend/features/app/*`).
- ✅ Welcome card — new `frontend/features/feed/welcome-card.tsx` warms the empty state.
- ✅ "Se déconnecter" pattern — folded into `frontend/features/app/UserMenu.tsx`.

### Interaction findings

- 🔁 Keyboard shortcuts (Esc / `/` / `n`) — Phase 1.5 polish, deferred.
- ✅ Skeleton loader — `frontend/features/feed/feed-skeleton.tsx` + Suspense in `(shell)/page.tsx`.
- ✅ Filters apply optimistic + "Effacer les filtres" affordance — `frontend/features/feed/active-filters.tsx` (now with `aria-live`).

### Trust / reassurance

- 🔁 "Qui est en ligne" / social proof on feed — Phase 1.5 trust pass.
- ✅ Help / contact / FAQ — new `frontend/app/app/(shell)/help/page.tsx` + sidebar link.
- 🔁 First-time tooltip / mini-tour — Phase 1.5 trust pass (NEXT_STEPS §1.5 "First-run tour").

### AI placeholder (per owner direction)

- 🔁 Composer "✨ Créer avec l'IA — bientôt" secondary action — reserved for Phase 2 prep §2.0.A.
- 🔁 Sidebar "✨ IA" disabled item — reserved for Phase 2 prep §2.0.B.

### Composer (expanded)

- ✅ Inline-expand pattern noisiness — handled in composer rebuild (`frontend/features/posts/compose-form.tsx`).
- ✅ Native `<select>` × 5 cross-cutting — killed by `frontend/components/ui/Select.tsx`.
- 🔁 Image upload / link insert / formatting — Phase 1.5.G (image attachments).
- 🔁 AI-create slot — Phase 2 prep §2.0.A.
- 🔁 Save-as-draft — Phase 1.5.J (drafts).
- ✅ "Annuler" / "Publier" visual weight — equalised in composer rebuild.
- ✅ Body textarea height — bumped + auto-grow in composer rebuild.
- ✅ Char counter on title — added in composer rebuild.
- ⏸️ Browser spell-check red underlines — visual nit, follow-up.
- 🔁 "Aperçu" before publish — Phase 1.5 polish.

### Post card

- ✅ Identity cluster + facebook-idiom actions row retained in `frontend/features/posts/post-card.tsx`.
- ✅ 3-dot menu for own posts (edit/delete) — wired in `frontend/features/posts/post-card.tsx`.
- 🔁 Bookmark / "Enregistrer" affordance — Phase 1.5.H.
- ✅ Zero-counts hidden — handled in card rebuild.
- ✅ Subject / level / region tags surfaced on the card — added in card rebuild.
- 🔁 "Partager" destination — basic share button in `frontend/features/posts/post-card.tsx`; richer share dialog deferred.
- ✅ Card-body click opens detail — wired in card rebuild.
- ✅ Title typography / avatar size — calibrated against the new typography scale + `.avatar` token.
- ✅ "Voir le post" affordance — wired in card rebuild.

---

## §5 — Post detail (`/app/posts/[id]`) + comments

- ✅ 🔴 **BLOCKER — `GET /posts/{id}` 500** — fixed in `backend/app/modules/posts/repository.py` (eager-load author on by-id path, matching `list_feed`). Confirmed page is reachable now.
- ✅ Post detail page rebuilt — `frontend/features/posts/post-detail.tsx` + route moved to `frontend/app/app/posts/[id]/page.tsx` (old `(shell)/posts/[id]/page.tsx` deleted to allow public-readable variant later).
- 🔁 Friendly "Désolé, ce post est introuvable" + error boundary — Phase 1.5.A (post detail public-readable + sign-up overlay).
- ⏸️ Test gap — no backend tests covering this; see ⏸️ "Backend tests" below.
- 🔁 `GET /posts/{id}/likes` endpoint + "who liked" modal — Phase 1.5.D.
- ✅ Comments thread component shipped and now renderable.
- 🔁 Richer share button destination (copy link / Web Share / dialog) — Phase 1.5 polish.

🔒 **Post visibility model — Option A implemented (public default + sign-up overlay shape).** Owner needs to confirm or pivot to Option B/C per FINDINGS §5 decision. The route move out of `(shell)` was the structural step to enable Option A; the overlay UI itself is Phase 1.5.A.

---

## §6 — Profile (own + edit + public)

### Own profile

- ✅ Recognises own viewing → "Modifier mon profil" button retained.
- ✅ Bio surfaced — bio now visible on `frontend/features/profile/profile-view.tsx`.
- 🔁 Follow / friend / message buttons — Phase 1.5.E (follow) + 1.5.I (DMs).
- 🔁 Subject chips → filter own posts — Phase 1.5 polish (chip variants are ready via `.chip-display`).
- 🔁 Stats ("X publications · Y abonnés · Z j'aime") — Phase 1.5 polish (follow counts need 1.5.E).
- 🔁 Profile tabs (Publications / À propos / Photos / Amis) — Phase 1.5.H (bookmarks needs tabs) brings the tab system.
- ⏸️ Public profile-by-another-account audit — couldn't audit; next-pass item.
- 🔁 "Partager mon profil" / "Inviter à suivre" — Phase 1.5.E (follow / discover surface).
- 🔁 "Membre depuis avril 2026" trust cue — Phase 1.5 trust pass.

### Own profile — visual

- ✅ Empty right half + page hero density — addressed in `frontend/features/profile/profile-view.tsx`.
- 🔁 Cover image / banner — Phase 1.5.B (avatar) covers identity; banner deferred to broader profile-design pass.
- 🔁 Real avatar (photo upload) — Phase 1.5.B.
- ✅ "Tes publications" heading + display chips (`.chip-display`) — wired.
- ✅ Avatar hero size — bumped per `.avatar` token usage in rebuild.

### Edit profile

- ✅ Outlined "Annuler" + bio char counter retained.
- 🔁 Avatar photo upload — Phase 1.5.B.
- ✅ "Niveau enseigné" / `Profile.levels` field — wired in `frontend/features/profile/profile-edit-form.tsx` (depends on migration `0002_profile_levels.sql` being run in Supabase — see Owner action items).
- ✅ Onboarding ↔ edit parity — confirmed in the rebuild.
- 🔁 Settings hub (Profil · Notifications · Confidentialité · Compte tabs) — Phase 1.5 "Settings hub" addendum.
- ✅ "Ton école" helper ambiguity fix mirrored in edit form.
- 🔁 "Voir mon profil public" preview button — Phase 1.5 polish.

### Public profile by ID

- ⏸️ Public-view-as-other-teacher audit — next-pass item, needs a second account.

---

## §7 — Authenticated app — mobile

- ✅ Header overlap (hamburger + logo + FT pill colliding with greeting) — fixed in `frontend/features/app/TopBar.tsx` + shell rebuild.
- ✅ Composer placeholder truncation — addressed by composer rebuild copy in `frontend/features/posts/compose-form.tsx`.
- ✅ Filter-chrome dominance — fixed by `frontend/features/feed/filter-bar.tsx` (collapsed by default).
- ✅ Bottom tab bar — added in `frontend/features/app/BottomTabBar.tsx`.
- ✅ Native `<select>` filters as OS sheets — replaced by `frontend/components/ui/Select.tsx`.
- ⏸️ Mobile hamburger drawer content audit — next-pass item.
- 🔁 Floating action button for "Nouvelle publication" — Phase 1.5 mobile polish (bottom tab bar covers the primary nav need; FAB is icing).
- ✅ Greeting + "Le fil" double title eaten — fixed in feed rebuild.

### Other mobile screens

- ⏸️ Onboarding / profile / profile-edit mobile re-audit — next-pass item (foundations are mobile-first by construction; visual verify pending).

---

## §8 — Backend / API

### Confirmed bugs

- ✅ `GET /posts/{id}` 500 — fixed in `backend/app/modules/posts/repository.py`.
- ⏸️ **No backend tests** — `pytest` declared, no `tests/` directory. Owner triage; we want at least a regression test for the 500 path before Phase 1.5.
- ✅ `echo=True` on SQLAlchemy engine — set to `echo=False` in `backend/app/core/db.py`.
- ✅ `python-jose` dep — removed from `backend/pyproject.toml`.

### Missing endpoints (every one is a forward Phase 1.5 build)

- 🔁 `GET /posts/{id}/likes` — Phase 1.5.D.
- 🔁 `POST /follow/{user_id}`, `DELETE /follow/{user_id}`, followers/following lists — Phase 1.5.E.
- 🔁 `GET /profiles?q=&subject=&level=&region=&school=` people-search — Phase 1.5.E.
- 🔁 Comment-level likes — Phase 1.5.C (reactions) / 1.5.D extension.
- 🔁 `GET /me/notifications`, mark-read — Phase 1.5.F.
- 🔁 `POST /uploads/avatars` / `POST /uploads/post-images` — Phase 1.5.B + 1.5.G.
- 🔁 Bookmarks endpoints — Phase 1.5.H.
- 🔁 DM threads + messages — Phase 1.5.I.
- 🔁 Drafts endpoints — Phase 1.5.J.

### Data model gaps

- ✅ `Profile.levels` — migration `backend/migrations/0002_profile_levels.sql` (⚠️ run in Supabase) + ORM + schema + form integration.
- ✅ Bio surfaced on profile view — `frontend/features/profile/profile-view.tsx`.
- 🔁 `Post.subject` / `Post.level` taxonomy richening — Phase 2 (AI module → chapitre) data work.
- 🔁 `Profile.role` (directeur / enseignant / inspecteur) — Phase 1.5 / B2B work, no slot in current scope.
- 🔁 Soft-delete on posts — Phase 1.5 backend hardening.

### Security & privacy

- ✅ JWT validation via `/auth/v1/user` retained.
- ✅ Pydantic input validation retained; `min_length=1` added to `?q=` in `backend/app/modules/posts/router.py`.
- ⏸️ **RLS verification script** — one-shot Supabase check before any go-live. Owner triage.
- ⏸️ **CORS prod check** — confirm `FRONTEND_ORIGIN` is tightly set in deployed env. Owner triage.
- ⏸️ **No rate limiting** — public surfaces `/posts` and `/profiles/{id}` still unprotected. Owner triage.

---

## §9 — Cross-cutting

### Error / validation handling

- ✅ Errors under-styled — full system landed: `.field-error`, `.form-summary`, `[aria-invalid]` styling in `frontend/app/globals.css`; `frontend/components/ui/FieldError.tsx`; `frontend/hooks/useFieldErrors.ts`.
- ✅ Error placement consistent — inline beside field + top-of-form summary on submit, applied across onboarding / profile-edit / composer.
- ✅ Errors clear on valid — handled in `useFieldErrors`.
- ✅ `aria-live` regions — added on `frontend/features/feed/active-filters.tsx` and error surfaces.
- 🔁 Success states / "✅ Publié" toasts — Phase 1.5 polish.

### Form controls

- ✅ Native `<select>` × 6 — replaced with `frontend/components/ui/Select.tsx`.
- ✅ `.chip` overloaded — split into `.chip-select` / `.chip-display` / `.chip-filter` variants in `frontend/app/globals.css` + `frontend/tailwind.config.ts`.
- ✅ Buttons consistent — composer + profile-edit "Annuler" both outlined now.

### Typography & density

- ✅ Page titles oversized — `.text-h1` / `.text-h2` / `.text-h3` / `.text-body-lg` / `.text-body` / `.text-caption` scale in `frontend/app/globals.css`, applied across rebuilt features.
- ✅ Empty horizontal space — feed / profile / profile-edit / onboarding rebuilds rebalance the column + right area.
- ✅ Modular scale — codified in typography utilities.

### Iconography & illustrations

- 🔁 Tunisia-specific visual cue — Phase 1.5 landing polish + identity art.
- 🔁 Illustrations in empty states — Phase 1.5 trust pass.
- ✅ Favicon — wired via Next Metadata in `frontend/app/layout.tsx`.

### Performance

- ✅ Font diet — `next/font` trimmed in `frontend/app/layout.tsx`.
- ✅ Backend `echo=False` in `backend/app/core/db.py`.
- 🔁 `next/image` discipline once avatars / post images land — Phase 1.5.B + 1.5.G.

### Accessibility

- ✅ Input contrast — design tokens tightened in `frontend/app/globals.css` + `tailwind.config.ts`.
- ✅ Focus rings — fix landed in `frontend/app/globals.css`.
- ✅ `aria-live` on error / filter messages — added.
- ✅ Custom `<Select>` keyboard accessibility — built into `frontend/components/ui/Select.tsx`.

### Copy & tone

- ✅ Tutoiement / vouvoiement split — verified preserved.
- ✅ Ambiguous "Ton école" helper — fixed in both onboarding + edit.
- ✅ "Module 1/2/3" jargon — removed from landing.
- ✅ "Roadmap" link in footer — removed from landing.

### Trust & social proof

- 🔁 "Qui est sur la plateforme" — Phase 1.5 trust pass.
- ✅ "Inviter un collègue" — sidebar entry + `frontend/components/ui/InviteColleagueModal.tsx`.
- ✅ Help / FAQ / contact link — `frontend/app/app/(shell)/help/page.tsx` + sidebar entry.
- 🔁 First-run tour — Phase 1.5 trust pass.

### AI placeholder strategy

- 🔁 Composer "✨ Créer avec l'IA — bientôt" — Phase 2 prep §2.0.A.
- 🔁 Sidebar "✨ IA" — Phase 2 prep §2.0.B.
- 🔁 Landing "voici à quoi ressemble le fil" — partially covered by `frontend/components/landing/feed-preview.tsx`; further alignment waits on module trio decision.

---

## §10 — CLAUDE.md / ROADMAP.md doc updates

- 🔒 **Audience age framing** — CLAUDE.md §1 still says "40–60-year-old Tunisian primary-school teacher". FINDINGS preamble clarifies owner intent is "no specific age range". Pending an explicit edit pass on CLAUDE.md; surfaced for owner sign-off.
- 🔒 **Module trio scope** — deferred decision; landing copy locked at Smart Prep / Co-création / Zen Pro; CLAUDE.md still lists Smart Prep / Smart Scan / Zen Pro. Don't rename until owner picks.
- 🔒 **Post visibility model** — Option A implemented structurally (route lifted out of `(shell)`); overlay UI itself is Phase 1.5.A. Owner needs to confirm or pivot.
- ✅ `python-jose` dep noted as removed.
- 🔁 §6 endpoint table expansion — once Phase 1.5 endpoints are planned, fold in.
- ✅ §9 module README rule retained as-is.

---

## §11 — Items we couldn't audit (next-pass list)

- ✅ Post detail page UX — unblocked by 500 fix; rebuilt in `frontend/features/posts/post-detail.tsx`.
- ✅ Comments thread rendering — now renderable; visual quality acceptable. Sort + delete-own audit ⏸️ next pass.
- ⏸️ Public profile-by-other-teacher view — still needs a second account.
- ⏸️ Share-button destination — basic click works; richer dialog is Phase 1.5 polish but the destination behaviour is unaudited.
- ⏸️ Mobile hamburger drawer content audit — next pass.
- ⏸️ Onboarding / profile / profile-edit on mobile — next pass.
- ⏸️ Logout-flow click-target audit — next pass.
- ⏸️ Network failure / offline behaviour — Phase 1.5.K (PWA) will surface this; current behaviour not audited.
- ⏸️ Long-content posts truncation / "Voir plus" — visual nit, follow-up.
- ⏸️ Lighthouse / CLS / LCP / TTI — no run yet; do once Phase 1.5.A is in.

---

## Owner action items pending

- ⚠️ **Run `backend/migrations/0002_profile_levels.sql`** in the Supabase SQL editor. Until this runs in production, the `Profile.levels` writes from onboarding / profile-edit will fail. Migration is idempotent and gated on `if not exists`.
- 🔒 **Module trio scope decision** (Smart Prep / Smart Scan / Co-création / Zen Pro mix). Locks CLAUDE.md §1 vs landing copy, gates Phase 2 placeholder copy, gates "Smart Scan" mentions.
- 🔒 **Post visibility model** — confirm Option A (public default + sign-up overlay) or pivot to B / C. Phase 1.5.A is parked on this decision.
- 🔒 **Subject list scope** — keep the broad list (current state) or prune to Tunisian primary-school subjects only. Affects onboarding chip set + landing audience framing.
- 🔒 **Audience age framing** — confirm CLAUDE.md §1 should drop the "40–60-year-old" line in favor of audience-wide framing per FINDINGS preamble.

## Open items list (Phase 0 hygiene — not Phase 1.5)

- ⏸️ Backend tests (`tests/` directory) — at minimum, regression test for `GET /posts/{id}`.
- ⏸️ RLS verification script before any go-live.
- ⏸️ CORS prod check (`FRONTEND_ORIGIN` tight in deployed env).
- ⏸️ Rate limiting on `/posts` and `/profiles/{id}`.
- ⏸️ Stat sourcing / "Source : …" footnotes on landing.
- ⏸️ "Demander une démo" CTA target — verify destination.
- ⏸️ Mobile re-audit of onboarding / profile / profile-edit / hamburger drawer / logout flow.

## Phase 1.5 punch list — UX slots reserved by Phase 0 but not built

These are the deferred items the audit cleared by intent — each maps to a planned Phase 1.5 / Phase 2 chunk per `docs/NEXT_STEPS.md`. Do **not** ship them ad-hoc; they wait their slot.

- 🔁 Public post-detail page + sign-up overlay → **1.5.A**.
- 🔁 Profile photo upload (avatars) → **1.5.B**.
- 🔁 Reactions beyond like → **1.5.C**.
- 🔁 "Who liked this" list + `GET /posts/{id}/likes` → **1.5.D**.
- 🔁 Follow / people-search / "Mes contacts" feed scope → **1.5.E**.
- 🔁 In-app notifications (bell + page) → **1.5.F**.
- 🔁 Image attachments on posts → **1.5.G**.
- 🔁 Bookmarks + profile tabs → **1.5.H**.
- 🔁 Direct messages (1-to-1) → **1.5.I**.
- 🔁 Drafts → **1.5.J**.
- 🔁 Mobile polish + PWA install (FAB, pull-to-refresh, install prompt) → **1.5.K**.
- 🔁 Email digests / search v2 / moderation → **1.5.L** (deferred).
- 🔁 First-run tour, "Inviter un collègue" copy iteration, settings hub split — Phase 1.5 trust pass (NEXT_STEPS §"items NOT in ROADMAP that the audit added").
- 🔁 Composer "✨ Créer avec l'IA — bientôt" + Sidebar "✨ IA" stub + landing copy alignment → **Phase 2 prep §2.0.A / §2.0.B / §2.0.C**.

## Phase 0 deliverables recap

**Lap 0 (smallest things first)**
- 500 fix on `GET /posts/{id}` in `backend/app/modules/posts/repository.py` (eager-load author).
- `echo=False` in `backend/app/core/db.py`.
- `python-jose` removed from `backend/pyproject.toml`.
- Roadmap link removed from landing footer (`frontend/components/landing/footer.tsx`).
- "MODULE 1 / 2 / 3" prefixes removed from landing modules (`frontend/components/landing/modules.tsx`).
- Slogan tightened in `frontend/components/landing/problem.tsx`.
- Mobile hamburger ✕ improved on landing.
- Favicon via Next Metadata in `frontend/app/layout.tsx` (kills the `/favicon.ico` 404).
- "Ton école" helper text disambiguated in onboarding + profile-edit forms.
- "ex." prefix on form placeholders.

**Wave 1 — Foundations**
- `Profile.levels` migration `backend/migrations/0002_profile_levels.sql` + ORM/schema/form integration.
- Font diet in `frontend/app/layout.tsx` (`next/font` weights trimmed).
- Design tokens — typography scale (`.text-h1` / `.text-h2` / `.text-h3` / `.text-body-lg` / `.text-body` / `.text-caption`), chip variants (`.chip-select` / `.chip-display` / `.chip-filter`), error system (`.field-error` / `.form-summary` / `[aria-invalid]`) in `frontend/app/globals.css` + `frontend/tailwind.config.ts`.
- Custom controls: `frontend/components/ui/Select.tsx`, `frontend/components/ui/FieldError.tsx`, `frontend/hooks/useFieldErrors.ts`.
- Layout shell: `frontend/features/app/{Sidebar,BottomTabBar,TopBar,UserMenu,shell}.tsx` + new `frontend/app/app/(shell)/help/page.tsx`.

**Wave 2 — Leaf-level polish (parallel)**
- Onboarding rebuild — `frontend/features/profile/onboarding-form.tsx`.
- Profile view + edit rebuild — `frontend/features/profile/{profile-view,profile-edit-form}.tsx`.
- Posts rebuild — `frontend/features/posts/{compose-form,post-card,post-detail}.tsx`.
- Post-detail route moved to `frontend/app/app/posts/[id]/page.tsx`; old `(shell)/posts/[id]/page.tsx` deleted (enables Phase 1.5.A public variant).
- Feed rebuild — `frontend/features/feed/{feed-page,filter-bar,active-filters,welcome-card}.tsx` and `frontend/components/ui/InviteColleagueModal.tsx` (replacing the older `features/feed/invite-colleague.tsx`).

**Wave 3 — Integration + cross-cutting**
- Landing polish — `frontend/components/landing/{hero,modules,tech,footer,feed-preview}.tsx`.
- TS fixes in `frontend/lib/api/{client,server}.ts`.
- Suspense in `frontend/app/app/(shell)/page.tsx` + shared `frontend/features/feed/feed-skeleton.tsx`.
- `aria-live` in `frontend/features/feed/active-filters.tsx`.
- `min_length=1` on `?q=` in `backend/app/modules/posts/router.py`.
- Focus-ring fix in `frontend/app/globals.css`.
- Invite-colleague modal at `frontend/components/ui/InviteColleagueModal.tsx` (sidebar entry wired).
- Welcome card at `frontend/features/feed/welcome-card.tsx`.
- Real `/help` page content at `frontend/app/app/(shell)/help/page.tsx`.

*With these three waves landed, FINDINGS.md is cleared for everything that wasn't intentionally deferred to Phase 1.5 / Phase 2 or flagged as owner-decision-pending. The audit is unblocked; Phase 1.5 can start once the owner action items above are answered.*
