# Pedagog'IA — Next Steps (post-Audit)

> Forward-looking plan. **This file picks up AFTER `docs/FINDINGS.md` is fully addressed.**

---

## Master goal + dep graph (locked 2026-05-16)

**Definition of done = "v1 launch-ready":**

1. ✅ **Phase 0 audit clear** — done (modulo open hygiene punch list, see below).
2. ✅ **Owner decisions locked** — module trio (Smart Prep / Co-création / Zen Pro), audience age dropped, post visibility Option A, subject list broad, hero AI promise kept.
3. ⏳ **All Phase 1.5 chunks 1.5.A → 1.5.K shipped E2E** (1.5.L — email digests / search v2 / moderation — deferred until v1 launches per the original NEXT_STEPS).
4. ⏳ **Phase 2 prep placeholders shipped** — composer "✨ Créer avec l'IA — bientôt" (§2.0.A) + sidebar "✨ IA" stub (§2.0.B). Landing alignment (§2.0.C) is no-op given the trio is locked.
5. ⏳ **Phase 2.A — first AI feature E2E** — Smart Prep (subject → module → chapitre → format → save / post → credits) shipped end-to-end. **Only 2.A counts as "done" — 2.B/C/D wait their slot per ROADMAP discipline.**
6. ⏳ **Phase 0 hygiene closed** — backend tests for the 500 path, RLS verify script, CORS prod check, rate limiting, source footnotes on landing, "Demander une démo" target verified, mobile re-audit pass.

**Order of execution (dep-aware, with parallelism strategy):**

| Stage | Work | Parallel-safe? |
|---|---|---|
| Stage 0 — NOW | Eyeball wave 1+2+3 via Playwright; user runs `0002_profile_levels.sql` in Supabase; optional Phase 0 hygiene cleanup batch | hygiene = parallel |
| Stage 1a | **1.5.A** Public post detail UX + overlay (already structurally in place from wave 2) | leaf — solo |
| Stage 1b | **1.5.B** Avatar upload (new Supabase Storage bucket + signed upload + `<Image>` swap on every avatar surface) | parallel-safe with 1a |
| Stage 1c | **1.5.G** Image attachments on posts | parallel-safe with 1a/1b |
| Stage 1d | **1.5.J** Drafts (depends on Option A visibility — now confirmed) | parallel-safe with 1a/1b/1c |
| Stage 2 | **1.5.C** Reactions beyond ❤ → **1.5.D** Who-liked list | sequential within branch (D consumes C's reaction kinds) |
| Stage 3 | **1.5.E** Follow + people-search (`/profiles?q=`) | independent of 1.5.A-D |
| Stage 4 | **1.5.F** Notifications + **1.5.I** Direct messages | parallel with each other, both gated on 1.5.E |
| Stage 5 | **1.5.H** Bookmarks + profile tabs system | leaf — solo |
| Stage 6 | **2.0.A + 2.0.B** Phase 2 prep placeholders | leaf — solo |
| Stage 7 | **1.5.K** Mobile polish + PWA install prompt + bottom-tab "+" affordance if owner reopens that decision | leaf — solo |
| Stage 8 | **2.A** Smart Prep first AI feature E2E (inference + UX, no textbook RAG yet) | independent — ✅ shipped 2026-05-16 |
| Stage 9 | **2.C** Admin panel (users dashboard + role auth + future textbook upload UI) | independent — buildable now, gates 2.B's PDF-upload surface |
| Stage 10 | **2.B** Textbook ingestion (PDF → chunked → embedded in pgvector → retrieval splice in `ai.service.generate`) | gated on legal answer re: textbook IP per ROADMAP §Phase 2 + on Stage 9 admin UI |
| Stage 11 | **v1 launch readiness** — hygiene punch list closed, Lighthouse pass, final E2E walkthrough | sequential |

**Working rules during this run (don't break):**

- One chunk = one feature = one bundle of PRs / commits. Don't smear chunks together.
- Audit findings respected on every chunk (see `docs/FINDINGS-RESOLVED.md` for the 🔁 deferred list — each chunk inherits its own deferred-finding subset).
- Module README + CLAUDE.md updated on every substantive surface change.
- Parallel where safe within a stage, sequential across stages.
- Eyeball at the end of each stage before starting the next.

**Open at this moment (Phase 0 hygiene — close in parallel batch or absorb into Stage 9):**

- Backend tests directory + regression test for `GET /posts/{id}`
- RLS verification one-shot script
- CORS prod-origin tightening
- Rate limiting on `/posts` and `/profiles/{id}`
- Stat sourcing / "Source : …" footnotes on landing hero
- "Demander une démo" CTA destination verification
- Mobile re-audit of onboarding / profile / profile-edit / hamburger drawer / logout flow
- Spell-check styling on composer (low priority visual nit)

---

> **Order of work (locked 2026-05-15 with owner):**
>
> 1. **Phase 0 — Audit fixes.** Burn down `docs/FINDINGS.md` from the smallest item to the biggest, organised in waves so independent fixes run in parallel. **Nothing in this NEXT_STEPS document starts until the audit is fully cleared.**
> 2. **Phase 1.5 — Core platform polish.** Build the Facebook-style social features that were already planned in `docs/ROADMAP.md §Phase 1.5` — *but baked from day one on the post-audit foundations* (custom controls, error styling, layout shell, etc.). That's the whole point of auditing first.
> 3. **Phase 2 prep — AI scaffolding (UX placeholders only).** No real AI build yet. We stake out the UX surfaces (composer "✨ Créer avec l'IA", sidebar "✨ IA" stub) so when the real model lands we're not re-doing layout.
> 4. **Phase 2 — AI features.** Real build, one feature E2E at a time, per `docs/ROADMAP.md §Phase 2` discipline. **Not now.**

> Everything below assumes the audit fixes are landed. Re-read `docs/FINDINGS.md` before starting any item here — many features in this doc reference the audit findings they must respect.

---

## Phase 0 (prerequisite) — Audit fixes

**Document:** `docs/FINDINGS.md` (~70+ findings across 11 sections).

**Execution model** (owner-confirmed direction; concrete waves to be drafted as a separate planning step once we sit down on FINDINGS):

- **Wave 1 — Foundations (sequential).** Things every later wave depends on:
  - Custom `<Select>` component (kills 6 native dropdowns)
  - Error styling system (red + icon + `aria-live`, consistent across forms)
  - `<Chip>` variants (selectable / display / filter)
  - Layout shell rebuild (sidebar density, mobile bottom-tab-bar, right-rail slot, kill the empty-half-of-viewport problem)
  - Typography scale (calibrated h1/h2/h3, fix oversized page titles)
  - Font payload diet (33 → ~6 faces)
  - Validation pattern (inline beside field, clear on valid, summary on submit)
  - **Backend 500 fix** on `GET /posts/{id}` (eager-load author)
  - Add the missing `Profile.level` field + onboarding level question
- **Wave 2 — Leaf-level polish (parallel agents).** Each touches a different module:
  - Onboarding redesign (uses Wave 1 primitives)
  - Composer redesign (incl. AI placeholder slot)
  - Feed shell redesign (filter collapse, right rail, FAB on mobile)
  - Profile redesign (bio surfacing, stats, banner, tabs)
  - Profile edit redesign
  - Post card polish (3-dot menu, hide zero counts, surface tags)
  - Post detail page (now unblocked by 500 fix) — including the anon "sign-up overlay" pattern (depends on §3 visibility decision)
- **Wave 3 — Integration + cross-cutting (sequential).** E2E walk-through to confirm the audit findings are actually cleared, add missing trust elements (help, invite a colleague, first-run tour), fix copy nits, add favicon, accessibility pass, perf check.

Owner will decide the exact wave/agent split during the planning session that follows the audit read.

---

## Phase 1.5 — Core platform polish (post-audit)

These are the `docs/ROADMAP.md §Phase 1.5` items, **re-ordered after the audit** based on owner priorities surfaced during the walkthrough.

Each item below is annotated with:
- **Why now** (the audit gap or user request that makes it urgent)
- **Depends on** (what must be in place from Phase 0 or earlier Phase 1.5 items)
- **Audit findings to respect** (specific sections of FINDINGS.md the build must honor)

### 1.5.A — Post detail public-readable + sign-up overlay
*(Promoted from "fix in audit" to "first Phase 1.5 build" because owner pushed it.)*

- **Why now:** owner request — Facebook-style "see the post but log in to interact". Today post detail is broken even for logged-in users (`GET /posts/{id}` 500); fixing it is in Phase 0, but turning the page into a public-shareable surface is its own feature.
- **What ships:**
  - `/app/posts/[id]` accessible without auth (re-parent the route outside `(shell)` or render the shell conditionally).
  - Server-rendered HTML with full post body + author block.
  - Logged-out viewers see a blurred bottom-of-card + a sticky sign-up panel: *"Connecte-toi pour réagir, commenter et suivre Fatma."* (Google OAuth pill).
  - OG meta tags (title, description, author, og:image — once avatars exist) for social-link previews.
  - Sitemap entries (`next-sitemap`) so posts are crawlable.
- **Depends on:** Phase 0 wave 1 (the 500 fix) + visibility decision in FINDINGS §5 confirmed as "public default".
- **Audit findings respected:** FINDINGS §5 (the 500 bug), §10 (visibility decision), §8 (missing endpoints — anon read already supported in principle).

### 1.5.B — Profile photo upload (avatar)
*(ROADMAP 1.5.a — promoted to top of Phase 1.5 by audit findings: "recognition by face" rule + initials avatars dominate every screen.)*

- **Why now:** every screen that shows a teacher (feed card, profile, sidebar, comment author) loses identity weight to gradient initials. Fixing this single thing lifts the whole product.
- **What ships:** Supabase Storage `avatars` bucket, signed-URL upload from `/app/profile/edit`, `avatar_url` column already exists in `profiles`. Default `object-cover` in the existing `.avatar` circle.
- **Depends on:** Phase 0 (storage bucket, secure upload helper).
- **Audit findings respected:** FINDINGS §6 (no avatar photo on profile), §1 audience rule "recognition by face".

### 1.5.C — Reactions beyond "like"
*(ROADMAP 1.5.b.)*

- **Why now:** owner roadmap says reactions are a Facebook-trained expectation. Today the only reaction is ❤; rich signals (Bravo, Inspirant, J'enseigne pareil) raise stickiness.
- **What ships:** add `kind enum` to `likes` table (default 'like'), backfill, drop default. Long-press picker on mobile, hover picker on desktop. Top-3 + "+" on mobile.
- **Depends on:** Phase 0 (post-card redesign — reactions live on the card).
- **Audit findings respected:** FINDINGS §4 (post-card lacks reactions richness), CLAUDE.md §1 (Facebook idiom).

### 1.5.D — "Who liked this" list
*(Not explicitly in ROADMAP — owner request 2026-05-15.)*

- **Why now:** owner asked "when can we see who liked our posts?". Confirmed gap in audit.
- **What ships:**
  - Backend: `GET /posts/{id}/likes?limit=&offset=` paginated, returns reactor `AuthorMini` records + reaction kind (once 1.5.C lands).
  - Frontend: click the heart count → modal listing reactors with avatar + name + school + reaction kind.
- **Depends on:** 1.5.C if reactions ship first (we render kind per reactor); independent if not.
- **Audit findings respected:** FINDINGS §4 (no who-liked surface), §5 (post detail page is the natural home).

### 1.5.E — Follow / people search
*(ROADMAP 1.5.d + owner request "search for friends based on filters or name".)*

- **Why now:** owner request 2026-05-15 — "why have comments if we're not gonna have follow/search?". Comments without a social fabric is shallow.
- **What ships:**
  - Backend: `follows (follower_id, followee_id)` table; `POST /profiles/{id}/follow` toggle; `GET /profiles?q=&subject=&level=&region=&school=&limit=&offset=` people-search endpoint (currently absent).
  - Frontend: "Suivre" button on profile + post cards; new `/app/discover` (or `/app/enseignants`) people-finder with chip filters and name search; sidebar item to access it.
  - **Feed scope toggle:** "Tout le fil" vs "Mes contacts" pill above the feed (default: all).
- **Depends on:** Phase 0 (custom `<Select>`/chip filters, profile redesign with follow button slot).
- **Audit findings respected:** FINDINGS §4 (no people-finder), §6 (no follow button on profile), §8 (missing `GET /profiles?q=`).

### 1.5.F — In-app notifications
*(ROADMAP 1.5.c.)*

- **Why now:** "what happened while I was away" is the second-strongest pull back. Audit flagged sidebar bell as a missing affordance.
- **What ships:**
  - Backend: `notifications` table per ROADMAP; insert from likes/comments/follows transactions; `GET /notifications`, `POST /notifications/mark-read`.
  - Frontend: bell icon in sidebar with unread count, dropdown of latest 10, `/app/notifications` full page.
  - Sentence-form copy: "Khadija a aimé ta fiche sur les fractions." — no badge counters in copy.
- **Depends on:** 1.5.E (follow notifications need the follow system).
- **Audit findings respected:** FINDINGS §4 (no notifications affordance), CLAUDE.md §1 (sentence-form notifications).

### 1.5.G — Image attachments on posts
*(ROADMAP 1.5.e + owner request 2026-05-15 "we should have file/image upload".)*

- **Why now:** owner request confirmed. Audit flagged it as the single biggest gap in the composer.
- **What ships:**
  - Backend: `post_attachments` table per ROADMAP; Supabase Storage `post-attachments` bucket; 5 MB cap, client-side downscale at 2000 px.
  - Frontend: image picker inside composer (post-redesign), single image v1, multi-image v2.
- **Depends on:** Phase 0 composer redesign (need the slot).
- **Audit findings respected:** FINDINGS §4 (composer has no image upload).

### 1.5.H — Bookmarks / "Garder pour plus tard"
*(ROADMAP 1.5.g.)*

- **Why now:** natural verb for fiches; audit flagged absence as visible.
- **What ships:** `bookmarks` table; `POST /posts/{id}/bookmark` toggle; bookmark icon on post card; "Mes ressources" tab on own profile.
- **Depends on:** Phase 0 (profile tabs system).
- **Audit findings respected:** FINDINGS §4 (no bookmark affordance), §6 (no tabs on profile).

### 1.5.I — Direct messages (1-to-1)
*(ROADMAP 1.5.f.)*

- **Why now:** "DM me for materials" is the natural follow-up to a public fiche post. Should come after follow exists.
- **What ships:** per ROADMAP — `conversations`, `messages` tables; Messenger-style UI; Supabase Realtime for fresh messages.
- **Depends on:** 1.5.E (follow as a precondition is debatable, but at minimum the people-finder must exist to start a conversation).
- **Audit findings respected:** FINDINGS §4 (no messages tab).

### 1.5.J — Drafts (saved-but-not-published)

- **Why now:** prerequisite for the AI composer flow (owner: "save or post" outcome). Standalone value too (long fiches need drafts).
- **What ships:** `is_draft` boolean on `posts` (or new visibility tier — see FINDINGS §5 decision); `POST /posts` accepts draft flag; composer adds "Enregistrer comme brouillon" button; `/app/drafts` page; "Drafts" entry on profile.
- **Depends on:** post visibility decision (FINDINGS §5).
- **Audit findings respected:** FINDINGS §4 ("Save as draft" missing from composer).

### 1.5.K — Mobile polish + PWA install
*(ROADMAP 1.5.k.)*

- Service worker, manifest, "Add to home screen" after first post.
- Bottom-tab nav (Phase 0 wave 1 baseline should cover most of this; PWA wraps it).
- **Audit findings respected:** FINDINGS §7 (mobile bottom nav missing).

### 1.5.L — Email digests, search v2, moderation
*(ROADMAP 1.5.h, 1.5.i, 1.5.j.)*

- **Defer until v1 launches** — keep ROADMAP plan as-is.

### Phase 1.5 — items NOT in ROADMAP that the audit added

These are smaller forward items that didn't merit their own ROADMAP entry but came up during the walkthrough:

- **Logged-out post detail OG tags + sitemap** → covered under 1.5.A.
- **Help / FAQ / contact** in sidebar — even a static page is enough.
- **"Inviter un collègue" referral surface** — a button in the sidebar that generates a sharable link with the inviter's name pre-filled. Critical Phase 1.5 growth lever.
- **First-run tour / empty-state warmth** — a small 3-step tooltip on first feed visit ("Voici le fil · Voici la composer · Voici ton profil"). Skippable.
- **Settings hub** — currently profile-edit is the only "settings" page. Time to split into Profil · Notifications · Confidentialité · Compte tabs.

---

## Phase 2 prep — AI placeholders (no real AI yet)

Per owner direction 2026-05-15: keep visible UX slots for the AI features without building them. Only ONE thing is certain — the in-composer AI creator.

### 2.0.A — "✨ Créer avec l'IA" composer button (placeholder)
- **What ships:** a secondary action in the composer header next to "Publier", labelled "✨ Créer avec l'IA — bientôt". Click → modal explaining the future flow (subject → module → chapitre → format → save or post → credits) + a small "Tiens-moi au courant" email collector.
- **Audit findings respected:** FINDINGS §4 (composer needs the AI slot), §9 (AI placeholder strategy).

### 2.0.B — Sidebar "✨ IA" disabled item
- **What ships:** a sidebar entry below "Profil", grey/disabled with tooltip "Bientôt disponible — fiche, quiz, exercices générés par IA."
- **Audit findings respected:** FINDINGS §9 (AI placeholder strategy).

### 2.0.C — Landing alignment
- Landing module trio stays as today (Smart Prep / Co-création / Zen Pro). No copy change yet — wait for owner's AI scope decision.
- **Audit findings respected:** FINDINGS §10 (module trio deferred).

---

## Phase 2 — AI features (build later, one E2E at a time)

Follow `docs/ROADMAP.md §Phase 2` strictly. Concretely:

- **2.A — Smart Prep** (or whatever the owner lands on as the first AI feature): build E2E per the data layer + inference layer + frontend plan in ROADMAP §2.a. Anchor on the composer's AI placeholder (Phase 2 prep 2.0.A) so layout doesn't change when real flow ships.
- **2.B / 2.C / 2.D** — only after the first AI feature is genuinely useful and shipped.

**Strict rules from ROADMAP §Phase 2 still apply:**
- No scaffolding ahead.
- Build one E2E or don't start.
- Legal answer on textbook IP before Smart Prep ships.

---

## Data / external dependencies (per ROADMAP §Data gaps)

- **Tunisian school list** — needed before "Suivre les profs de mon école" (sub-feature inside 1.5.E follow). Owner gathering.
- **Textbook PDFs** — gated by legal answer; only Phase 2 cares.
- **Teacher email-domain verification** — moderation precondition; defer until public launch.

---

## Working agreement

- Re-read `docs/FINDINGS.md` before starting any 1.5.X feature — every audit finding the feature touches must be respected.
- **One module = one feature.** Update its README on the same commit (CLAUDE.md §3).
- **Audit findings list grows during execution.** If a Phase 1.5 build surfaces a new visual/interaction/copy issue, log it in `FINDINGS.md` under the appropriate section. The audit doc lives — it doesn't freeze the day it was written.
- **Don't ship a 1.5.X feature that re-introduces a Phase 0 fix** (e.g., don't add another native `<select>` after we built the custom one). The audit is a quality contract.

---

*Created 2026-05-15 after the Playwright E2E audit walkthrough.*
