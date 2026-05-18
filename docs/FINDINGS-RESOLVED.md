# Pedagog'IA — Audit Resolution Tracker

> Companion to `docs/FINDINGS.md`. Tracks every audit finding's status + every roadmap stage shipped through this point. **This doc is the canonical session-handoff** — read this first when picking up the project in a new chat.
>
> **Last updated:** 2026-05-18 (post Stage 9 / Phase 2.C).

## Legend

- ✅ **Cleared** — fix landed, verified in code (and where applicable, in playwright eyeball).
- 🔁 **Deferred** — intentionally moved to a future phase per `docs/NEXT_STEPS.md`. Not abandoned.
- ⏸️ **Open** — actionable but not yet shipped. Flagged for triage.
- 🔒 **Owner decision pending** — blocked on a product decision.

## Status summary

| Status | Count | Notes |
|---|---|---|
| ✅ Cleared | ~95 | All Phase 0 audit findings + all Phase 1.5 chunks A→K + Phase 2.A Smart Prep + Phase 2.C admin panel. |
| 🔁 Deferred | ~8 | Email digests (1.5.L), search v2, moderation, suspend/delete admin actions, Realtime swap (Phase 2 polish), Smart Scan AI feature. |
| ⏸️ Open | 5 | Slowapi proper re-enable, Lighthouse pass, proper PWA square+maskable icons, profile-view banner overlap nit, mobile re-audit. |
| 🔒 Owner decision pending | 2 | Legal answer on Tunisian textbook IP (gates Stage 10 / 2.B), GitHub PAT for AI provider (gates Smart Prep runtime). |

---

## Phase 0 audit — fully cleared

Every finding from `docs/FINDINGS.md` §1 → §11 is either ✅ or assigned to a Phase 1.5 chunk. The session that originally produced this doc covered the full scan; subsequent work delivered the deferred items.

**Quick recap of Phase 0 deliverables (already documented in earlier sections of this file's prior revisions):**
- **Lap 0** (10 trivial fixes): GET /posts/{id} 500 fix, echo=False, python-jose removed, landing roadmap link removed, MODULE prefixes stripped, slogan tightened, mobile drawer ✕ bumped to 44px, favicon via Metadata, "Ton école" helper text disambiguated, "ex." placeholder prefix.
- **Wave 1 (foundations)**: Profile.levels migration, font diet, design tokens (typography/chip/error), `<Select>` + `<FieldError>` + `<FormSummary>` + `useFieldErrors`, layout shell rebuild (sidebar / mobile bottom-tab / reserved right-rail).
- **Wave 2 (leaf redesigns)**: onboarding rebuild, profile view+edit rebuild, posts (composer + card + detail moved out of `(shell)` for public visibility), feed rebuild.
- **Wave 3 (integration)**: landing polish (hero composition, feed-preview section, Tunisia silhouette, footer fix), TS cleanup (2 errors → 0), Suspense boundary, aria-live on filter strip, focus-ring fix, ?q= empty rejection, real `/help` page, sidebar invite, welcome card.

**Critical post-wave fix (2026-05-18):** `tailwind.config.ts` content[] was missing `./features/**` → every responsive class used only in features (`lg:hidden`, `hidden lg:flex`, etc.) was silently dropped from production CSS. Single-line fix (commit `1912a36`) unblocked visual verification of every wave shipped.

---

## Phase 1.5 — Core platform polish

All chunks A → K shipped. L deferred per the original plan.

| Chunk | Feature | Migration | Commit |
|---|---|---|---|
| **1.5.A** | Public post detail + sign-up overlay + sitemap.ts + robots.ts | — | (wave 3 + Stage 1) |
| **1.5.B** | Avatar upload (Supabase Storage `avatars`, 5MB cap, downscale to 512×512) + `<Avatar>` + `<AvatarUpload>` | `0003_avatar_storage_policies.sql` | `450ebe5` |
| **1.5.C** | Reactions beyond ❤ (6 kinds: like / heart / bravo / inspiring / same / applause) + `<ReactionPicker>` + long-press / hover | `0006_like_reactions.sql` | `80b0af2` |
| **1.5.D** | Who-reacted modal (paged, tabbed by kind) | — (uses 0006) | `f146db6` |
| **1.5.E** | Follow + people-search + `/app/enseignants` + feed scope toggle ("Tout le fil" / "Mes contacts") + `<FollowButton>` | `0007_follows.sql` | `4b5f306` |
| **1.5.F** | In-app notifications (sentence-form, no badges in copy) + `<NotificationsBell>` with 30s polling + `/app/notifications` | `0008_notifications.sql` | `2a3ffb0` |
| **1.5.G** | Image attachments on posts (max 4, jpeg/png/webp, downscale to 2000px) + `<ImageUpload>` | `0004_post_attachments.sql` | `cd2a269` |
| **1.5.H** | Bookmarks ("Mes ressources" 3rd profile tab, own-only) + Bookmark/BookmarkCheck card icon | `0010_bookmarks.sql` | `c1353cd` |
| **1.5.I** | Direct messages (1-to-1, RLS-gated, unique-pair index) + `<MessageThread>` + `<MessagesBell>` topbar icon | `0009_messages.sql` | `422715b` |
| **1.5.J** | Drafts (is_draft + published_at, RLS rewrite) + composer "Enregistrer comme brouillon" + `/app/drafts` | `0005_post_drafts.sql` | `1f6db13` |
| **1.5.K** | PWA install banner + service worker + offline.html + mobile back-chevron on deep routes + composer FAB on feed mobile | — | `565765c` |
| 1.5.L | Email digests / search v2 / moderation | — | 🔁 deferred to v1.1 |

**Phase 1.5 polish nits intentionally deferred to v1.1** (not blocking launch):
- "Aperçu" preview in composer
- Pull-to-refresh
- Keyboard shortcuts (Esc / `/` / `n`)
- "Voir le post" affordance polish
- Stat sourcing footnotes on landing
- iOS PWA install hint flow
- Image cropping UI in AvatarUpload
- Bookmark folders/categories

---

## Phase 2 — AI features

| Chunk | Feature | Migration | Commit |
|---|---|---|---|
| **2.0.A + 2.0.B** | Composer AI placeholder + Sidebar AI stub (shipped early in waves 1-2) | — | (waves 1-2) |
| **2.A** | **Smart Prep** — first AI feature E2E. GitHub Models marketplace (gpt-4o-mini default, env-configurable). 5 free credits per teacher (decrement-FIRST atomic transaction, refund on failure). Form: matière + niveau + chapitre + format (Fiche/Quiz/Exercices) + optional context → AI-generated → fills composer title + body. | `0011_ai_credits.sql` | `f8a9ea7` |
| **2.B** | Textbook ingestion (PDF → chunked → embedded → pgvector RAG → retrieval splice in `ai.service.generate`) | future | ⏸️ **gated**: legal answer on Tunisian textbook IP + owner collecting PDFs |
| **2.C** | **Admin panel** — desktop-only `/app/admin`. Users table (search + paged), credit top-up (1-100, atomic + audit row), conditional sidebar item. View-only — no suspend/delete in v1. | `0012_admin_role.sql` | `e3c60cb` |

**Owner action items for Phase 2:**
1. ⚠️ **Add `GITHUB_TOKEN` to `backend/.env`** with `models:read` scope (https://github.com/settings/tokens) — Smart Prep currently fails at runtime without it.
2. 🔒 **Legal answer on textbook IP** — gates Stage 10 (2.B).
3. 📚 **Collect Tunisian textbook PDFs** — gates Stage 10.

---

## Brand + critical fixes shipped this session

| Commit | What |
|---|---|
| `73edfe5` | CLAUDE.md: lock module trio (Smart Prep / Co-création / Zen Pro), drop "40-60-year-old" framing |
| `f84b34f` | NEXT_STEPS.md: master goal + dep-aware execution plan |
| `c020129` | Disable slowapi rate-limiting (hotfix — needs response param refactor before re-enable) |
| `1912a36` | **CRITICAL**: tailwind.config.ts content[] missing features/** — was silently dropping every responsive class |
| `c235a4b` | New square `icon.svg` brand mark + wordmark layout in shell chrome (replaces squished 1600×522 PNG) |
| `c5d6704` | NEXT_STEPS.md: lock Stages 10 (2.B textbook) + Stage 11 (launch readiness) |

---

## Database state

**12 migrations applied to remote Supabase via MCP this run:**

| # | Name | Owner-grant after | Notes |
|---|---|---|---|
| 0001 | init (pre-session) | — | profiles, posts, likes, comments |
| 0002 | profile_levels | (run manually by owner) | `levels text[]` on profiles |
| 0003 | avatar_storage_policies | — | `avatars` bucket + 4 policies |
| 0004 | post_attachments | — | table + `post-attachments` bucket + policies |
| 0005 | post_drafts | — | `is_draft` + `published_at` + RLS rewrite |
| 0006 | like_reactions | — | `reaction_kind` enum + `likes.kind` column |
| 0007 | follows | — | follows table + RLS (read-all, insert/delete own) |
| 0008 | notifications | — | table + `notification_kind` enum |
| 0009 | messages | — | conversations + messages + unique-pair index |
| 0010 | bookmarks | — | composite-PK table + RLS |
| 0011 | ai_credits | — | `profiles.ai_credits_remaining smallint default 5` + `ai_generations` audit |
| 0012 | admin_role | `update profiles set is_admin=true where id='d797bc41-d8ad-4838-ba9f-1b2ecd583c8c'` (Fatma) | `profiles.is_admin` + `admin_credit_grants` audit |

**RLS posture confirmed:** every public schema table has RLS on. Storage buckets `avatars` + `post-attachments` are public-read (per-folder ownership write).

---

## Open Phase 0 hygiene (carry forward to Stage 11)

These are tracked but not blocking — close them in the launch-readiness pass.

- ⏸️ **Slowapi proper re-enable** — currently `limiter.enabled = False` in `backend/app/main.py` (commit `c020129`). Needs every decorated route to accept `response: Response` so slowapi can inject X-RateLimit headers. ~30 min refactor.
- ⏸️ **Backend tests run** — `backend/tests/` exists (22 tests including 2 regression tests for the lap-0 500 path) but never run in this session. Owner action: `cd backend && uv pip install -e ".[dev]"` then `pytest -v`.
- ⏸️ **Lighthouse pass** — no Lighthouse run yet. Do once on mobile + desktop before launch.
- ⏸️ **Proper PWA icon set** — `frontend/public/icon.svg` works as favicon + small chrome icon, but PWA spec wants 192×192 + 512×512 PNG (square + maskable). Currently the manifest references `/logo.png` (1600×522 wordmark) which will letterbox in installed home-screen tiles. Generate via a converter tool, or wait until you have a designed icon set.
- ⏸️ **Profile-view banner overlap** — name "Fatma Trabelsi" overlaps the gradient banner. Wave-2 profile-view positioning needs a small CSS tweak (~5 min).
- ⏸️ **Mobile re-audit** — screenshot timeout prevented a 390px screenshot this session. DOM snapshot confirmed structure is right.

---

## Items intentionally deferred

| Item | Phase | Why |
|---|---|---|
| Email digests | 1.5.L | Defer until v1 launches per original ROADMAP |
| Search v2 (relevance ranking) | 1.5.L | Same |
| Moderation tools | 1.5.L | Same |
| Suspend / delete admin actions | 2.C v2 | Owner decision — view + top-up only for v1 |
| Realtime swap (DMs, notifications) | Phase 2 polish | Polling works for v1; swap to Supabase Realtime when scale warrants |
| Smart Scan (OCR) | — | Not in committed trio per owner decision 2026-05-15 |
| Zen Pro | — | Landing-only for v1; no in-app surface until Phase 2 |
| Typing indicators in DMs | Phase 2 polish | Needs Realtime |
| Reactions on comments | Phase 2 polish | Composer reactions only for v1 |
| Group chats / channels | Phase 2 | Not in scope |

---

## Owner decisions resolved (2026-05-16)

| Decision | Resolution |
|---|---|
| Profile.levels cardinality | Multi-select (mirrors subjects) — JSONB-style `text[]` |
| Mobile bottom-tab slots | Fil · Enseignants · Notifs · Profil (no center FAB) |
| Right-rail v1 content | Empty / reserved (wave 2 leaves don't populate; future v1.1 polish) |
| Module trio | Smart Prep / Co-création / Zen Pro (Smart Scan dropped) |
| Post visibility model | Option A — public default + sign-up overlay for anon interactions |
| Subject list scope | Keep broad (covers primary + collège + lycée per "no age range" clarification) |
| Audience age framing | Dropped — "Tunisian teacher (any level, any age)" |
| Hero AI promise | Keep "Gagne 3 h par jour grâce à l'IA" — feed-preview section closes credibility gap below the fold |
| AI provider | GitHub Models marketplace (free for MVP testing) |
| Smart Prep credit model | 5 free credits per teacher; admin can top up; "Premium bientôt" overlay when 0 |
| Admin identity | `is_admin boolean` on profiles |
| Admin actions v1 | View + top-up credits only (no suspend/delete) |
| Admin shell theme | Same dark teal app theme, reuses AppShell |
| Admin viewport | Desktop-only — mobile shows "optimisée pour grand écran" message |

---

## Where to pick up in the next session

1. **Verify owner ran action items**: `GITHUB_TOKEN` in `backend/.env`, eyeball the app on a phone.
2. **Stage 10 (Phase 2.B) — textbook ingestion** — needs (a) owner's legal answer on Tunisian textbook IP, (b) owner-provided PDFs, (c) pgvector setup in Supabase, (d) embedding pipeline, (e) splice into `ai.service.generate` between `build_user_prompt` and the LLM call.
3. **Stage 11 — launch readiness** — close the 5 ⏸️ open items above, run Lighthouse on mobile + desktop, do a final E2E walkthrough.
4. **Eventually** — admin v2 (suspend/delete + role-edit endpoint + credit-grant history viewer + textbook upload UI for Phase 2.B).

The repo is at `github.com/RideneFiras/PedagogIA`. Main branch is the source of truth (no feature branches in this session). 21 commits in this run.
