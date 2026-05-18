# Pedagog'IA — Project Guide

> Claude / collaborator brief. Read this **before touching any file** in this repo.

**This folder is the project root.** Opening Claude Code or VS Code here gives the complete working context — there's nothing required from any parent folder. Historical brainstorming material (original cahier des charges, early logo iterations) lives outside the repo in a sibling folder; treat it as reference only, do not import from it. The technical forward plan is in `docs/ROADMAP.md` — read that **second**, after this file.

---

## 1. What this is

**Pedagog'IA** (formerly "MUALLEM" — never use that name in user-facing strings) is a social platform for Tunisian teachers.

- **Phase 1 (now) — Social MVP**: Google OAuth login, teacher profiles (full name, subjects, school, region, bio), posts (CRUD + like + comment + share), feed with subject / level / region filters + free-text search + paginated "afficher plus", per-teacher profile pages.
- **Phase 1.5 (next) — Facebook-style polish**: profile photos, reactions beyond like, in-app notifications, follow, image attachments on posts, direct messages, bookmarks. See `docs/ROADMAP.md` for the ordered list.
- **Phase 2 (later) — AI features**: Smart Prep (fiche generation aligned with official textbooks), Co-création (the social MVP — already shipped under Phase 1), Zen Pro (burnout / wellbeing). Smart Scan (paper exercise OCR) is **NOT** in the committed trio — landing copy and this doc agree on Smart Prep / Co-création / Zen Pro. The only confirmed AI UX slot is the in-composer creator (subject → module → chapitre → format → save / post → credits) reserved for Smart Prep. **Do not scaffold AI features ahead.** Build the first one E2E or don't start; details in `docs/ROADMAP.md` §Phase 2.

### Audience reality check — **non-negotiable**

The primary user is a **Tunisian teacher** (any level — primary, collège, lycée — any age), already comfortable with **Facebook**, suspicious of "new app" learning curves. Every UI decision in the authenticated app must pass the test "would this feel like a different version of Facebook?". Where the landing page can be more editorial, the app interior must lean familiar:

- One chronological feed. No algorithmic black-box reordering.
- Big touch targets (≥ 44 px), generous spacing, 16 px base font (22 px on reading blocks).
- Reactions in a Facebook idiom (👍 ❤️ 🎓 …), not abstract +/-.
- Notifications as **sentences**, not badge counters ("Khadija a aimé ta fiche").
- French throughout. Tutoiement. "Fil" not "Feed". "Publier" not "Post". No app jargon.
- Avatars matter — recognition by face > by name.

Mobile-first is non-negotiable — 80 % of traffic will be phones. Test every change at 390 px before declaring done.

## 2. Repository layout

```
pedagogia-build/
├── CLAUDE.md                       ← this file
├── docs/
│   ├── ROADMAP.md                  ← forward plan: Phase 1.5 chunks + Phase 2 AI strategy
│   └── brainstorming/              ← historical reference (cahier des charges, early logos). Read-only.
├── Makefile                        ← `make dev` boots both stacks
├── frontend/                       ← Next.js App Router (TS + Tailwind + Framer Motion)
│   ├── app/
│   │   ├── globals.css             ← shared design tokens + .card, .input, .chip, .btn-*
│   │   ├── layout.tsx
│   │   ├── page.tsx                ← landing
│   │   ├── auth/callback/route.ts  ← Supabase OAuth callback handler
│   │   └── app/                    ← authenticated area
│   │       ├── layout.tsx          ← auth gate only
│   │       ├── onboarding/page.tsx
│   │       └── (shell)/            ← profile-required, wrapped in sidebar shell
│   │           ├── layout.tsx
│   │           ├── page.tsx        ← /app — feed
│   │           ├── posts/[id]/page.tsx
│   │           └── profile/
│   │               ├── page.tsx
│   │               ├── edit/page.tsx
│   │               └── [id]/page.tsx
│   ├── components/landing/         ← marketing-only components (untouched in app)
│   ├── features/                   ← feature-scoped UI, each ships a README.md
│   │   ├── app/         README.md  ← sidebar shell
│   │   ├── auth/        README.md  ← Google OAuth helpers
│   │   ├── comments/    README.md  ← thread component
│   │   ├── feed/        README.md  ← feed page + filter + search + load-more
│   │   ├── posts/       README.md  ← card / detail / compose / share button
│   │   └── profile/     README.md  ← view / edit / onboarding form
│   ├── lib/
│   │   ├── api/client.ts           ← typed fetch w/ auto Bearer (browser)
│   │   ├── api/server.ts           ← typed fetch from cookies (RSC)
│   │   ├── api/errors.ts           ← shared ApiError class
│   │   ├── supabase/browser.ts
│   │   ├── supabase/server.ts
│   │   ├── env.ts
│   │   └── utils/avatar.ts         ← initials() + avatarGradient(seed)
│   ├── hooks/                      ← (empty for now)
│   ├── types/api.ts                ← mirrors backend Pydantic schemas
│   └── public/logo.png             ← transparent brand mark
└── backend/                        ← FastAPI (Python 3.10+, async SQLAlchemy 2)
    ├── app/
    │   ├── main.py
    │   ├── core/
    │   │   ├── config.py           ← env loading (auto-rewrites postgres→postgres+asyncpg)
    │   │   ├── db.py               ← engine + Base + get_db()
    │   │   ├── security.py         ← Supabase auth via GET /auth/v1/user (no JWT secret)
    │   │   ├── deps.py             ← re-exports
    │   │   └── pagination.py       ← Page[T] generic
    │   ├── modules/                ← each ships a README.md
    │   │   ├── reference/   README.md  ← curriculum data (levels / subjects / regions)
    │   │   ├── profiles/    README.md
    │   │   ├── posts/       README.md
    │   │   ├── likes/       README.md
    │   │   ├── comments/    README.md
    │   │   └── meta/        README.md  ← /health + /me
    │   └── shared/
    ├── migrations/0001_init.sql    ← run once in Supabase SQL editor
    ├── pyproject.toml
    ├── pyrightconfig.json
    └── .env.example
```

Each backend feature module follows: `models.py` (ORM) + `schemas.py` (Pydantic) + `repository.py` (DB) + `service.py` (logic) + `router.py` (FastAPI). Don't merge layers without asking.

## 3. Module README rule — **mandatory**

> **Every folder under `frontend/features/` and `backend/app/modules/` must contain a `README.md`.**

The README documents *what the module is for*, *its public surface*, *its data*, *its dependencies*, and *the gotchas a future maintainer needs to know*.

### When you touch a module, update its README

If you:
- Add a new endpoint / component / export → update **Public surface**
- Add or change a field on a model / schema → update **Data**
- Add a new module dependency → update **Dependencies**
- Discover a footgun → add it to **Conventions / gotchas**

If you create a **new module folder**, you create its `README.md` in the same commit. Don't ship the folder without the doc.

### PR review enforcement

When the user runs `/review` on this repo, the reviewer (Claude or human) **must**:

1. List every module folder touched by the diff.
2. For each, confirm the module's `README.md` was updated **if** the change is substantive — defined as any of: a new export / endpoint / route, a model or schema field change, a new dependency on another module, a behaviour change worth documenting (race condition, perf trick, gotcha).
3. Block the review (request changes) if a substantive module change ships without its README updated.

Trivial typo / lint-only / pure-style changes don't require README updates.

The same rule applies to `CLAUDE.md` itself: if the diff changes the design tokens, the endpoint surface, the security posture, or the run/setup story, `CLAUDE.md` must be updated too.

### Template

```markdown
# Module / Feature — <Name>

## Purpose
One or two sentences. What problem this module solves.

## Public surface
- Backend: list of routes (method, path, auth, behaviour)
- Frontend: list of exported components, helpers, types

## Data
- Schemas / ORM models / types — the shapes that flow in and out
- Validation rules worth knowing (max lengths, whitelist sets, etc.)

## Dependencies
- Other modules in this repo that this one depends on
- Notable libs

## Conventions / gotchas
- Patterns to keep — what's intentional and shouldn't be "fixed"
- Footguns — what looks wrong but isn't
- Performance notes (subqueries, N+1 avoidance, caching)
```

Keep each README under ~80 lines. The goal is fast onboarding, not exhaustive prose.

## 4. Stack

| Layer | Tech | Notes |
|---|---|---|
| Frontend | Next.js 14 App Router · TS · Tailwind · Framer Motion · lucide-react · @supabase/ssr | `localhost:3010` |
| Backend | FastAPI · uvicorn · SQLAlchemy 2 async · asyncpg · httpx | `localhost:8000` |
| Auth | Supabase Auth (Google OAuth) | Backend validates via `GET /auth/v1/user` (anon key + bearer), no JWT secret managed locally |
| Database | Supabase Postgres (transaction pooler, port 6543) | `prepared_statement_cache_size=0` because PgBouncer transaction mode forbids prepared statements. **RLS enabled on every table.** |

## 5. Brand & design tokens — **DO NOT IMPROVISE**

### Brand
- Name: `Pedagog'IA`
- Logo: `frontend/public/logo.png` (transparent, white wordmark + teal icon)
- Tagline: *L'assistant IA de l'enseignant tunisien.*

### Colors (wired in `tailwind.config.ts` + `globals.css`)
```ts
bg:         '#162639'     // page background — dark navy
primary:    '#26bc9e'     // main titles + primary CTAs — teal mint
white:      '#FFFFFF'     // secondary titles + secondary CTAs
surface:    '#1C3148'     // cards / elevated
surface-2:  '#1F3954'     // hover / pricing-popular
text:       'rgba(255,255,255,0.82)'
text-muted: 'rgba(255,255,255,0.55)'
border:     'rgba(255,255,255,0.10)'
```

Dark-mode by default. No light surprise blocks. No gradient text.

### Shared CSS classes (`globals.css`)
Use these — do NOT re-invent inline styles for primitives:
- `.glow-bg` — ambient teal glow background
- `.card`, `.card-interactive` — surface with hover-lift
- `.chip` — base pill shape; pair with one variant:
  - `.chip-select` (toggleable, pairs with `.chip-active` when selected)
  - `.chip-display` (read-only, no hover/cursor — for profile tags)
  - `.chip-filter` (with `.chip-remove` × icon slot — for active filter pills)
- `.input`, `.select`, `.textarea` — form fields. Set `aria-invalid="true"` to switch them to the error state automatically (red border + red focus ring).
- `.field-error` — inline message under a field (red, 14 px, icon-ready)
- `.form-summary` — top-of-form validation recap panel
- `.btn-primary`, `.btn-outline` — CTA buttons
- `.avatar` — gradient base; combine with `lib/utils/avatar.ts` `avatarGradient(seed)` + `initials(name)` to render
- Typography utilities (semantic, prefer over `text-3xl`/`font-bold` combos in app surfaces): `.text-display` (landing hero only), `.text-h1`, `.text-h2`, `.text-h3`, `.text-body-lg` (long-form reading), `.text-body`, `.text-caption`. Same names exist as Tailwind `font-size` utilities (`text-h1`, `text-body`, etc.) for one-off use in JSX.

### Typography
- Titles: **Montserrat** 700 / 800
- Body: **Inter** 400 / 500 / 600
- 16 px base, 22 px on "comfortable reading" blocks

### Voice
- **Tutoiement** for teacher-facing copy (B2C)
- **Vouvoiement** for school / institution copy (B2B — landing only)
- **Never use technical jargon** on public UI (LLM, RAG, OCR, FAISS, scikit-learn, Tesseract). Use it freely inside `backend/` source.
- No "Bientôt" / "Coming soon" badges. No hackathon / MutualHack / ESS mentions.

## 6. Endpoints (current)

Backend (FastAPI on `:8000`):

**Core (Phase 1)**

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | – | Liveness |
| GET | `/me` | required | Echo verified identity |
| GET | `/reference` (+ `/levels`, `/subjects`, `/regions`) | – | Curriculum data |
| POST | `/profiles` | required | Onboarding |
| GET / PATCH | `/profiles/me` | required | Own profile |
| GET | `/profiles/{id}` | – | Public read (now returns followers_count, following_count, following, ai_credits_remaining, is_admin) |
| GET | `/profiles` | optional | **1.5.E** People search: `?q=&subject=&level=&region=&school=&limit=&offset=` |
| GET | `/posts` | optional | Feed: `?subject=`, `?level=`, `?region=`, `?author_id=`, `?q=` (min_length=1), `?scope=all\|contacts`, `?limit=`, `?offset=` |
| POST | `/posts` | required | Create. Accepts `attachment_urls[]` (max 4), `is_draft` |
| GET | `/posts/{id}` | optional | Single post (eager-loads author + attachments) |
| PATCH / DELETE | `/posts/{id}` | required | Own only. PATCH accepts `is_draft` (publishes a draft when true→false) |
| POST | `/posts/{id}/like` | required | **1.5.C** Toggle — body `{kind?: like\|heart\|bravo\|inspiring\|same\|applause}`. Returns `{liked, likes_count, kind, reactions_summary}` |
| GET | `/posts/{id}/reactions` | optional | **1.5.D** Paged reactor list: `?kind=&limit=&offset=` |
| GET | `/posts/{id}/comments` | – | Paged comments |
| POST | `/posts/{id}/comments` | required | Add comment |
| DELETE | `/comments/{id}` | required | Own only |

**Phase 1.5**

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST / DELETE | `/profiles/{id}/follow` | required | **1.5.E** Idempotent toggle. Returns `{following, followers_count, following_count}` |
| GET | `/profiles/{id}/followers` | optional | **1.5.E** Paged followers |
| GET | `/profiles/{id}/following` | optional | **1.5.E** Paged followees |
| GET | `/me/notifications` | required | **1.5.F** Paged `?limit=&offset=` |
| GET | `/me/notifications/unread-count` | required | **1.5.F** `{count}` |
| POST | `/me/notifications/{id}/read` | required | **1.5.F** Mark single |
| POST | `/me/notifications/read-all` | required | **1.5.F** Mark all, returns count |
| GET / POST | `/me/conversations` | required | **1.5.I** GET = paged list; POST = get-or-create with `{other_id}` |
| GET | `/me/conversations/unread-count` | required | **1.5.I** `{count}` |
| GET / POST | `/conversations/{id}/messages` | required | **1.5.I** GET marks read as side effect |
| POST | `/posts/{id}/bookmark` | required | **1.5.H** Idempotent toggle |
| GET | `/me/bookmarks` | required | **1.5.H** Paged own bookmarks |
| GET | `/me/drafts` | required | **1.5.J** Paged own drafts |

**Phase 2 (AI + admin)**

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/ai/credits` | required | **2.A** `{credits_remaining}` |
| POST | `/ai/smart-prep` | required | **2.A** Body `{subject, level, chapitre, format, additional_context?}` → `{title, body, credits_remaining}`. Atomic credit decrement + refund on failure. |
| GET | `/admin/users` | admin | **2.C** `?q=&limit=&offset=` paged AdminUserOut |
| GET | `/admin/users/{id}` | admin | **2.C** Detail |
| POST | `/admin/users/{id}/credits` | admin | **2.C** Top-up body `{amount}` (1-100), inserts audit row |

Frontend routes (Next.js on `:3010`):

| Path | Notes |
|---|---|
| `/` | Marketing landing |
| `/auth/callback` | Supabase OAuth code-exchange handler |
| `/app` | Feed (filters + search + load-more) |
| `/app/onboarding` | First-time profile setup |
| `/app/posts/[id]` | Post detail + comments |
| `/app/profile` | Own profile |
| `/app/profile/edit` | Edit own profile |
| `/app/profile/[id]` | Any teacher's profile |

## 7. Run

### Both at once
```bash
cd pedagogia-build
make install   # first time only
make dev       # boots backend (8000) + frontend (3010); Ctrl+C stops both
```

### One at a time
```bash
make frontend
make backend
make stop      # force-kill anything left
```

### Supabase setup (once)
1. Create a Supabase project. Copy from **Settings → API**: URL, anon key, service-role key.
2. Settings → Database → **Transaction pooler** URI (port 6543) → `DATABASE_URL`.
3. **Authentication → Providers → Google** → enable + paste Google Cloud OAuth client ID + secret.
4. **Authentication → URL Configuration** → add `http://localhost:3010/auth/callback` to redirect URLs.
5. **SQL Editor → New query** → paste `backend/migrations/0001_init.sql` → Run. Idempotent.
6. Add OAuth consent screen test users in Google Cloud Console.

## 8. Security — non-negotiable

### Secrets
- **Never commit `.env`**. Both `frontend/.env.local` and `backend/.env` are gitignored.
- **`SUPABASE_SERVICE_ROLE_KEY` is server-only.** Bypasses RLS. Never to the frontend, never logged, never in error responses.
- Frontend uses the **anon key** only — RLS protects data.

### Authentication
- Frontend handles the Google OAuth dance via `@supabase/ssr`. Session sits in secure cookies.
- API calls attach `Authorization: Bearer <jwt>` (see `lib/api/client.ts` / `server.ts`).
- Backend validates every token via `GET <SUPABASE_URL>/auth/v1/user` (`core/security.py`). Result cached for 60 s keyed by SHA-256 of the token. Never logs the token.

### Database
- **RLS is ON for every table** (`profiles`, `posts`, `likes`, `comments`). Policies: read-all + write-own.
- Parameterised queries only (SQLAlchemy). **Never f-string SQL.**

### Input validation
- Every body is a Pydantic model with explicit constraints (`min_length`, `max_length`).
- Reference ids validated against in-memory whitelists.
- Pagination capped (`limit ≤ 50`, `offset ≤ 10_000`).

### CORS
- Locked to `FRONTEND_ORIGIN` (comma-separated). Production lists only deployed origin — never `*`.
- `allow_credentials=True` requires explicit origins.

### Defence in depth
- Frontend validation is UX, not security — repeat server-side.
- The JWT `sub` claim is the only identity the backend trusts.
- Never log full bodies if they could contain PII. Never log tokens or DB rows.

### Things to never do
- Disable RLS to "make a query work" — fix the policy.
- Use the service-role key from the frontend.
- `git commit --no-verify` to bypass hooks.

## 9. Working on this repo with Claude

- **Default behaviour:** before adding a new dep, check existing libs. Before a new module, check existing modules.
- **Don't add features that weren't asked for.** The user has rejected scope creep multiple times.
- **Don't scaffold ahead.** Especially true for Phase 2 / AI: build one feature E2E or don't start. See `docs/ROADMAP.md`.
- **Edit existing files** — don't create parallel implementations.
- **Never put secrets in code** — `.env.example` + `get_settings()` / `env`.
- **Touching a module = updating its README.** See §3.
- **`/review` enforces the README rule.** Reviewers (Claude or human) flag substantive module changes without doc updates as blockers.
- **For UI:** start the dev server, verify via Playwright MCP, scroll programmatically to trigger `whileInView` reveals before screenshotting. Test at 390 px before declaring done.
- **For backend:** keep endpoints small. >50 lines in a route → split into the service.

## 10. Anti-patterns (learned this session — do not repeat)

- No "Bientôt" / "Coming soon" badges.
- No hackathon / MutualHack / ESS / roadmap mentions on public pages.
- No technical jargon on the landing.
- No fake testimonials, no stock photos of people.
- No Class Manager mention (cut from scope).
- Don't paste a Supabase Direct Connection URL into `.env` — Tunisian ISPs have no IPv6 route. Use the **transaction pooler** (port 6543).
- Don't paste passwords with `[` `]` brackets left in — they're placeholder markers, not part of the value.

---

*Updated 2026-05-15 (project-root self-contained context + ROADMAP.md + Facebook-style UX rule + /review enforcement of module READMEs).*
