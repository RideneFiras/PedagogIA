# backend/tests — pytest suite

## Run

```bash
cd backend
uv pip install -e ".[dev]"      # installs pytest, pytest-asyncio, aiosqlite
pytest -v                       # runs the full suite
pytest -v tests/test_posts.py   # one file
```

`pytest-asyncio` runs in `asyncio_mode = "auto"` (see `pyproject.toml`), so
plain `async def test_*` functions are picked up — no decorator needed.

## Architecture

- **In-memory SQLite per test.** `conftest.py::engine` builds a fresh
  `sqlite+aiosqlite:///:memory:` engine and applies the full `Base.metadata`
  per test. No real Postgres or Supabase is contacted.
- **`db_session` fixture** yields an `AsyncSession` against that engine.
- **`client` fixture** yields an `httpx.AsyncClient(transport=ASGITransport(app))`
  with `get_db`, `require_user`, and `optional_user` overridden via
  `app.dependency_overrides`.
- **Auth is mocked by header convention.** Tests pass `auth_headers(user_id)`
  (defined in `conftest.py`); the overridden `require_user` parses the UUID
  back out and returns a fake `CurrentUser`. No HTTP call to Supabase.
- **Seed helpers** — `seed_profile(**overrides)` and
  `seed_post(*, author_id, **overrides)` write a row and return the model.

## Gotchas

- **Postgres-only column types are patched.** The production models use
  `postgresql.UUID` and `postgresql.ARRAY` — neither compiles on SQLite.
  `conftest._patch_columns_for_sqlite` swaps them for `sa.Uuid` and `sa.JSON`
  before `metadata.create_all`. If you add a model using another PG-only
  column type (HSTORE, JSONB, INET, ...), extend that function.
- **If a test fails on `Profile.levels` with a "no such column" error**, the
  test DB wasn't recreated for that test. Check that you're using the
  `client`/`db_session` fixtures and not a hand-rolled engine. The
  production migration (`migrations/0001_init.sql`) is *not* applied — the
  test schema is created from the SQLAlchemy models, so the model is the
  source of truth in tests.
- **Real Supabase is never hit.** Env vars are set to placeholder values at
  the top of `conftest.py` before `app.main` is imported, and the auth deps
  are overridden. If a test starts depending on `httpx` calls to Supabase,
  it'll fail — that's the intended trap.
- **Levels regression test.** `test_create_profile_with_levels` round-trips
  `levels: ["primaire-1", "primaire-2"]`. If the column or schema field
  disappears, this turns red.
