# Pedagog'IA — Technical Roadmap

> Internal engineering plan. Pitch / business / ESS framing lives in `docs/internal/cahier-des-charges.docx` (and `docs/pitch/` once the team drops material there). Keep this file technical.

---

## Why we're building this

Tunisian primary teachers lose 15–20 hours a week to admin and prep, burn out at >40 %, and have no digital tools built for their context (offline, multilingual AR/FR, official curriculum). Pedagog'IA splits the help in two phases:

1. **Phase 1 — Social MVP** (shipped): a Facebook-style network where teachers post, react, comment, share resources, and find peers by subject / level / region. The familiar UX matters — most of our users will be 40–60, comfortable with Facebook, suspicious of "new app" learning curves.
2. **Phase 2 — AI** (future): generation tools (fiche / quiz / exercise / remediation) anchored to the official textbooks, plus OCR for paper exercises and a soft burnout indicator.

We are at the end of Phase 1's MVP. Everything below assumes the current shipped state described in **§ Current state**.

---

## Current state (as of round 4)

Auth + onboarding → done · Feed (compose, filter, search, load-more) → done · Post detail with comments → done · Likes (optimistic) → done · Share (copy link) → done · Profile pages (own + others + edit) → done · Module READMEs everywhere → done. Backend is FastAPI + Supabase Postgres with RLS on every table; auth is verified via Supabase's `/auth/v1/user`, no JWT secret managed locally. Design tokens unified in `globals.css`.

See `CLAUDE.md §6` for the full endpoint + route surface.

---

## Audience-driven UX principles (Facebook-style for older teachers)

Every UI decision below should pass through these filters. Newer chrome / cleverness loses to familiarity here.

- **One feed, one rhythm.** The home tab is THE feed. No carousels of "stories", no algorithmic black-box reordering by default — chronological + filters.
- **Big touch targets, generous spacing.** 44 px minimum. Bigger fonts on body (we're at 16 px base + 22 px reading blocks — keep both).
- **Reactions over a single "like".** Facebook trained everyone to expect 👍 ❤️ 🎓 etc. We should add this — see Phase 1.5 below.
- **Avatars first.** Recognition by face beats name. Profile photo upload is high value, low effort — prioritize.
- **No jargon, ever.** "Fil" not "Feed". "Publier" not "Submit". "Réagir" not "React". French throughout.
- **Notifications you understand at a glance.** "Khadija a aimé ta fiche sur les fractions" — sentence form, not badges with cryptic counters.
- **Direct messages are familiar.** Eventually a "Messages" tab, again Facebook-style. Not Slack-style channels.
- **Groups by school / city / subject.** A natural extension once we have enough teachers. Not for MVP.
- **Mobile-first is non-negotiable.** 80 % of traffic will be phones. Test every change at 390 px before declaring done.

---

## Phase 1.5 — Core platform polish (next chunks, no AI)

Ordered roughly by user value × build cost.

### 1.5.a — Profile photo upload
- **Why:** recognition is the single biggest pull toward "this feels like a real network" for our audience.
- **How:** Supabase Storage bucket `avatars`, signed-URL upload from the frontend, `avatar_url` on `profiles` (column already exists). Image-crop UX is overkill for v1 — accept any aspect, render `object-cover` in the existing `.avatar` circle.
- **Risk:** content moderation. We are not Facebook — for an MVP we trust the closed teacher community. Add a "Signaler" link on profiles / posts only when we go public.

### 1.5.b — Reactions beyond "like"
- **Why:** richer signal, familiar Facebook pattern.
- **How:** extend `likes` table with a `kind: enum('like','heart','grad_cap','idea','clap')` column. Migration is straight: add column with default 'like', backfill, drop default. RLS unchanged.
- **UX:** long-press / hover on the heart icon opens a small picker. Don't show all five on mobile by default — show top-3 + "+".

### 1.5.c — Notifications (in-app, no email yet)
- **Why:** "what happened while I was away" is the second-strongest pull back to the app.
- **How:**
  - `notifications` table: `id, recipient_id, actor_id, kind ('post_liked'|'post_commented'|'comment_replied'|'profile_followed'), subject_id (uuid), read_at, created_at`
  - Insert from the backend at the relevant moments (in `likes.service.toggle` when liking — not on unlike — etc.). Use the SAME transaction as the original write so a like + notification stay consistent.
  - `GET /notifications` paginated, `POST /notifications/mark-read` for one or all.
  - Frontend: bell icon in the sidebar with a small unread count, dropdown listing latest 10. Full page at `/app/notifications`.
- **Realtime nice-to-have:** Supabase Realtime channel for fresh notifications. Defer to Phase 1.6.

### 1.5.d — Follow / friends
- **Why:** lets the feed eventually scope to "people I know" + drives notification relevance.
- **How:**
  - `follows` table: `(follower_id, followee_id)` unique pair. Simple one-way follow like Twitter, not a confirm-friend dance like Facebook — friction matters for older users.
  - `POST /profiles/{id}/follow` (toggle), `GET /profiles/{id}/followers`, `GET /profiles/{id}/following`.
  - "Suivre" button on profile pages.
  - **Feed scope toggle:** "Tout le fil" vs "Mes contacts" pill at the top of the feed. Default: all. We don't have density yet to make followed-only the default.

### 1.5.e — Image attachments on posts
- **Why:** teachers WILL want to attach a photo of the board, an exercise, a flyer.
- **How:**
  - `post_attachments` table: `id, post_id, kind ('image'), url, width, height, position`.
  - Multi-image support but keep v1 to single image to bound complexity.
  - Supabase Storage bucket `post-attachments` with public read.
  - Cap upload size at 5 MB, downscale client-side before upload (canvas resize at 2000 px max edge).

### 1.5.f — Direct messages (1-to-1)
- **Why:** "I taught this last year, DM me for the materials" is the natural follow-up to a public post.
- **How:** new tables `conversations` (`a_id`, `b_id` sorted; unique pair) and `messages` (`conversation_id, sender_id, body, read_at, created_at`). RLS: only participants can read.
- **UX:** Messenger-style — list of conversations on the left, thread on the right (desktop) / stack (mobile). Real-time via Supabase Realtime — DMs are the place where realtime is worth the complexity.
- **Defer:** group DMs, attachments in DMs, voice notes.

### 1.5.g — Bookmarks / "Garder pour plus tard"
- **Why:** the natural verb for fiches.
- **How:** trivial — `bookmarks (user_id, post_id, created_at)` unique pair, `POST /posts/{id}/bookmark` toggle, a "Mes ressources" tab on the profile page.

### 1.5.h — Notification email digests
- **Defer until v1 launches.** Daily / weekly summary of activity. Needs an email provider (Resend / Postmark) and unsubscribe handling.

### 1.5.i — Search v2 (full-text)
- **Today's search** is `LOWER(title) LIKE` + `LOWER(body) LIKE`. Fine for hundreds of posts; falls over at thousands.
- **Upgrade path:** add a `tsvector` column on `posts` with a Postgres trigger, use `websearch_to_tsquery`. Index with GIN.
- **Trigger:** ≥ 1000 posts in the DB.

### 1.5.j — Reporting / moderation
- **When public.** Closed-beta with verified teachers needs none of this. The day we open registration, we need:
  - `reports (reporter_id, target_kind, target_id, reason, status)`
  - A simple admin view (we'll be the admins)
  - Soft-delete on posts / comments instead of cascade

### 1.5.k — Mobile polish + PWA install
- Service worker, manifest, "Add to home screen" prompt at the right moment (after first post created — not on landing).
- Push notifications go through the PWA. Decide once we have notifications working in-app.

---

## Phase 2 — AI features (planned, NOT scaffolded yet)

### Strategy

**Do NOT scaffold all AI features upfront.** Each scaffolded-but-empty endpoint is dead weight that drifts out of date. The discipline:

1. Pick **one** AI feature.
2. Build it E2E (data layer + backend + frontend) until it's actually useful.
3. Only THEN start the second one.

This avoids the "five half-built modules" trap. Order matters because Smart Prep depends on having textbook PDFs indexed; Smart Scan and Zen Pro can ship independently of it.

### 2.a — Smart Prep (highest value, longest build)

Spec is in `docs/internal/cahier-des-charges.docx` §2.1 + §2.2. Concrete plan:

**Data layer (build first, no UI):**
- New module: `backend/app/modules/manuals/`
- Tables: `manuals (id, title, level, subject, source_url, indexed_at)`, `manual_chunks (id, manual_id, page, text, embedding vector(1536))`
- Storage: Supabase bucket `manuals` (private) for the source PDFs
- pgvector extension (Supabase supports it natively)
- Ingestion script: pull PDF → split per 500-token chunks → embed via OpenAI text-embedding-3-small (cheaper) or Mistral embed → store
- One-off command: `python -m app.scripts.ingest_manual <path-to-pdf>`. Not an endpoint yet — admin operation only.

**Inference layer:**
- Module `backend/app/modules/smart_prep/`
- One endpoint at first: `POST /smart-prep/fiche` — `{manual_id, page_range, level: 'initial'|'intermediaire'|'avance'}` → streams an SSE response with the generated fiche.
- Provider abstraction: `app/modules/smart_prep/providers/` with `mistral.py` + `openai.py` behind a single `LLMProvider` protocol. Default is whichever is cheaper at build time.
- Use **structured outputs** (JSON-mode) so the response is `{summary, key_points[], examples[], suggested_diagrams[]}` — easy to render predictably.
- Cap: 1 generation per user per minute (simple in-memory rate limit at first; move to Redis when we hit production).

**Frontend:**
- New route `/app/lab/smart-prep` (note the `/lab` segment — reserves URL space for future AI tools without polluting the main nav)
- Form: pick manual / chapter / difficulty level → submit → SSE stream renders the fiche live
- Save the generated fiche as a private post (visible only to the author until they "Publier dans le fil")

**Open questions:**
- **Textbook ingestion is a legal / IP question.** The official Ministry textbooks: do we have permission to ingest? Get this answered before shipping. If no — the user uploads their own; we never ship preloaded manuals.
- **Arabic embeddings quality.** OpenAI's text-embedding-3 handles Arabic reasonably. Mistral less so. Probably stick with OpenAI for embeddings, Mistral for generation, until we benchmark.

### 2.b — Smart Scan (OCR)

- Endpoint: `POST /smart-scan` multipart upload → returns `{extracted_text, blocks[]}`
- Provider: Tesseract (fra + ara language packs) running in a worker — too slow for synchronous request, queue it via Supabase Edge Function or a Cloud Run worker
- Frontend: phone-friendly capture UI (just `<input type="file" accept="image/*" capture>` for now, no in-app camera)
- Output gets dropped into a normal post editor so the teacher can clean it up

### 2.c — Zen Pro (burnout indicator)

- Just an analytics endpoint at first: `GET /zen-pro/metrics` returns `{late_night_logins_7d, generations_24h, weekend_activity_4w}`
- No ML yet — descriptive statistics over the user's existing event data
- Promote to a "score" only after we have enough users to calibrate (~200 active)
- Frontend: a small "Comment tu vas?" card on the dashboard. Never a number. Always a sentence: "Trois soirées tardives cette semaine. Pense à souffler."

### 2.d — Bibliothèque Co-création (peer-validated library)

This already exists IMPLICITLY as our posts feed with high-rated posts. The "AI recommendation" angle from the spec (§3 Module 3) is just a ranking layer on top of the existing data — defer until we have enough posts to rank.

### What NOT to do in Phase 2

- Don't try to ship offline-first on day one. The original spec mandates it; for a web MVP it doesn't apply — that's a mobile app concern.
- Don't ship Smart Prep without the legal answer on textbook IP. Reframe as "you upload your textbook" if that's blocked.
- Don't add an AI page to the nav before its first feature is genuinely useful.

---

## Data gaps (need addressed externally before Phase 1.5.d / 2.a)

| Data | Why we need it | Current state | Next step |
|---|---|---|---|
| Tunisian school list | Better profile autocomplete + "Suivre les profs de mon école" | Free text | The user is gathering this; integrate as autocomplete when ready |
| Textbook PDFs | Smart Prep ingestion | None | Confirm IP / permission with the Ministry or via partnership |
| Region → délégation mapping | Finer geo-filtering | 24 gouvernorats only | Defer |
| Teacher email-domain verification | Trust signal, anti-spam | None | When public: verify against `@edunet.tn` or similar |

---

## How we work on this repo

- **One module = one feature.** When you add a feature, you add a module. When you touch a module, you update its README. See `CLAUDE.md §3`.
- **Don't scaffold ahead.** Build E2E or don't start. (Phase 2 strategy above.)
- **Trust the user-facing voice rules.** Tutoiement for teachers, no jargon, no "Bientôt" badges, no investor copy.
- **Security defaults are in CLAUDE.md §8.** Re-read before every backend change.

---

*Last updated: 2026-05-15.*
