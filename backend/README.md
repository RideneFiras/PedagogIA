# Pedagog'IA — Backend

FastAPI service. Verifies Supabase JWTs and talks to Supabase Postgres.

## Run

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -e .
cp .env.example .env   # fill in Supabase keys
uvicorn app.main:app --reload --port 8000
```

Open http://localhost:8000/docs (dev only).

## Migrations

Schema is in `migrations/0001_init.sql`. Run it once in the Supabase SQL editor
after creating the project. It's idempotent.

## Endpoints

| Method | Path     | Auth     | Notes                                       |
|--------|----------|----------|---------------------------------------------|
| GET    | /health  | public   | Liveness probe                              |
| GET    | /me      | required | Returns the verified user's id/email/role   |

Add new routers under `app/routers/` and wire them in `app/main.py`.
