# Pedagog'IA

A social platform for Tunisian teachers, with an AI assistant that drafts lesson sheets, quizzes and exercises.

Teachers already share material on Facebook, so the app is built to feel familiar: one chronological feed, large touch targets, a French interface and a phone-first layout.

![The feed, with a shared lesson sheet](docs/screenshots/eyeball-08-new-logo.jpeg)

## What it does

- **Feed:** posts with attachments, reactions, comments and drafts, filtered by subject, level and region.
- **People:** teacher profiles, follows, direct messages, notifications and bookmarks.
- **Smart Prep:** pick a subject, a level and a chapter, and get a lesson sheet, a quiz or exercises to edit before posting. Each teacher gets 5 free AI credits.
- **Admin:** a role-protected admin area.

| Home page | A shared lesson |
| --- | --- |
| ![Home page](docs/screenshots/01-landing-desktop-above-fold.png) | ![A lesson post with its discussion](docs/screenshots/eyeball-10-post-detail.jpeg) |

## Stack

| Part | Built with |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion |
| Backend | FastAPI, async SQLAlchemy |
| Data and sign-in | Supabase Postgres, Google sign-in |
| AI | GitHub Models |

## Run it locally

You need Node.js, Python 3.10 or newer, and a Supabase project.

1. Copy the example environment files in `frontend/` and `backend/`, then fill in your own keys.
2. Run the SQL files in `backend/migrations/` in order, in the Supabase SQL editor.
3. Install and start both apps:

```bash
make install
make dev
```

Each backend module has its own README in `backend/app/modules/`.

Built by [Firas Ridene](https://firasridene.tech), AI engineer in Tunis.
