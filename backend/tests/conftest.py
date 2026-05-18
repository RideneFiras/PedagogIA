"""Test infrastructure for the Pedagog'IA backend.

Goals
-----
* Boot the FastAPI app with the smallest possible test rig — no real Supabase,
  no real Postgres. Tests must run offline.
* Provide one `client` fixture (an `httpx.AsyncClient` bound to the ASGI app)
  and one `db_session` fixture (an `AsyncSession` against an in-memory SQLite
  database that is created and torn down per test).
* Provide an `auth_as` helper that "logs in" a fake user for one request by
  attaching a marker bearer token — `optional_user` / `require_user` are
  overridden via `app.dependency_overrides` so we never hit the real
  `/auth/v1/user` endpoint.

Gotchas you should know
-----------------------
1. **Env vars set BEFORE app import.** `app.core.config.get_settings()` runs at
   module load — if Supabase / DB env vars are missing the import fails. We
   therefore set placeholder values in `os.environ` *before* importing `app`.

2. **Postgres-specific types swapped for SQLite.** The production models use
   `postgresql.UUID(as_uuid=True)` and `postgresql.ARRAY(String)`. Neither
   compiles on SQLite. We rewrite those columns to the cross-dialect
   `sqlalchemy.Uuid` and `sqlalchemy.JSON` *before* calling `metadata.create_all`.
   If a future model uses another PG-only column type, add it to `_patch_columns_for_sqlite`.

3. **Test DB lives in memory.** Each test gets a fresh engine. The `aiosqlite`
   driver is async-compatible.

4. **Profile.levels regression check.** `test_create_profile_with_levels` will
   fail with a column-not-found error if the column is missing from the model.
   That's the intended signal — see `backend/tests/README.md`.
"""

from __future__ import annotations

import os
import uuid
from collections.abc import AsyncIterator
from typing import Any

import pytest

# ---------------------------------------------------------------------------
# 1) Env vars BEFORE any `app.*` import.
# ---------------------------------------------------------------------------
os.environ.setdefault("APP_ENV", "dev")
os.environ.setdefault("APP_PORT", "8000")
os.environ.setdefault("FRONTEND_ORIGIN", "http://localhost:3010")
os.environ.setdefault("SUPABASE_URL", "https://test.supabase.invalid")
os.environ.setdefault("SUPABASE_ANON_KEY", "test-anon-key")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")
os.environ.setdefault("SUPABASE_JWT_SECRET", "test-jwt-secret")
# Placeholder DB URL — we don't actually use the configured engine in tests,
# but Settings will refuse to load without it.
os.environ.setdefault("DATABASE_URL", "postgresql://test:test@localhost:5432/test")

# ---------------------------------------------------------------------------
# 2) Now safe to import the app and its bits.
# ---------------------------------------------------------------------------
import sqlalchemy as sa  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy.dialects.postgresql import ARRAY as PG_ARRAY  # noqa: E402
from sqlalchemy.dialects.postgresql import UUID as PG_UUID  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine  # noqa: E402

from app.core.db import Base, get_db  # noqa: E402
from app.core.security import CurrentUser, require_user  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.posts.router import optional_user  # noqa: E402

# Side-effect imports so every model is registered on Base.metadata before
# we call metadata.create_all.
from app.modules.comments.models import Comment  # noqa: E402, F401
from app.modules.likes.models import Like  # noqa: E402, F401
from app.modules.posts.models import Post  # noqa: E402, F401
from app.modules.profiles.models import Profile  # noqa: E402, F401


# ---------------------------------------------------------------------------
# 3) Make the Postgres-only column types SQLite-compatible.
# ---------------------------------------------------------------------------
def _patch_columns_for_sqlite() -> None:
    """Rewrite PG-only column types to portable ones so SQLite can build the schema.

    Only touches column `.type` — does not change relationships or constraints.
    Idempotent: safe to call multiple times.
    """
    for table in Base.metadata.tables.values():
        for col in table.columns:
            if isinstance(col.type, PG_UUID):
                col.type = sa.Uuid(as_uuid=True)
            elif isinstance(col.type, PG_ARRAY):
                col.type = sa.JSON()


_patch_columns_for_sqlite()


# ---------------------------------------------------------------------------
# 4) Per-test SQLite engine + session.
# ---------------------------------------------------------------------------
@pytest.fixture
async def engine():
    """Fresh in-memory SQLite engine per test, with the full schema applied."""
    eng = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        future=True,
    )
    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield eng
    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await eng.dispose()


@pytest.fixture
async def session_factory(engine):
    return async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


@pytest.fixture
async def db_session(session_factory) -> AsyncIterator[AsyncSession]:
    """An `AsyncSession` bound to the per-test engine."""
    async with session_factory() as session:
        yield session


# ---------------------------------------------------------------------------
# 5) Dependency overrides — feed the same session to every request, mock auth.
# ---------------------------------------------------------------------------
# Header convention used by the `auth_as` helper:
#   Authorization: Bearer test-user-<uuid>
# The override below parses that UUID back out and returns a fake CurrentUser.
_AUTH_PREFIX = "test-user-"


def _parse_test_token(token: str | None) -> CurrentUser | None:
    if not token or not token.startswith(_AUTH_PREFIX):
        return None
    raw = token[len(_AUTH_PREFIX):]
    try:
        return CurrentUser(id=uuid.UUID(raw), email=f"{raw}@test.invalid", role="authenticated")
    except ValueError:
        return None


@pytest.fixture
async def client(session_factory) -> AsyncIterator[AsyncClient]:
    """ASGI test client with `get_db`, `require_user`, `optional_user` overridden."""

    async def _override_get_db() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    # `require_user` — pull token from request, return user or 401.
    from fastapi import HTTPException, Request, status

    async def _override_require_user(request: Request) -> CurrentUser:
        auth = request.headers.get("authorization") or request.headers.get("Authorization")
        token = auth.removeprefix("Bearer ").strip() if auth else None
        user = _parse_test_token(token)
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing bearer token",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return user

    async def _override_optional_user(request: Request) -> CurrentUser | None:
        auth = request.headers.get("authorization") or request.headers.get("Authorization")
        token = auth.removeprefix("Bearer ").strip() if auth else None
        return _parse_test_token(token)

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[require_user] = _override_require_user
    app.dependency_overrides[optional_user] = _override_optional_user

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# 6) Helpers exposed to tests.
# ---------------------------------------------------------------------------
def auth_headers(user_id: uuid.UUID) -> dict[str, str]:
    """Bearer header that the overridden auth dep will accept as `user_id`."""
    return {"Authorization": f"Bearer {_AUTH_PREFIX}{user_id}"}


@pytest.fixture
def make_user_id():
    """Factory for fresh UUIDs in tests."""
    def _factory() -> uuid.UUID:
        return uuid.uuid4()
    return _factory


@pytest.fixture
async def seed_profile(db_session: AsyncSession):
    """Insert a `Profile` row and return it. Pass kwargs to override defaults."""

    async def _seed(**overrides: Any) -> Profile:
        defaults: dict[str, Any] = {
            "id": uuid.uuid4(),
            "full_name": "Fatma Test",
            "school": "École primaire Test",
            "region": "tunis",
            "subjects": ["arabe", "mathematiques"],
            "levels": ["primaire-1"],
            "bio": None,
            "avatar_url": None,
        }
        defaults.update(overrides)
        profile = Profile(**defaults)
        db_session.add(profile)
        await db_session.commit()
        await db_session.refresh(profile)
        return profile

    return _seed


@pytest.fixture
async def seed_post(db_session: AsyncSession):
    """Insert a `Post`. Caller must pass `author_id` (FK)."""

    async def _seed(*, author_id: uuid.UUID, **overrides: Any) -> Post:
        defaults: dict[str, Any] = {
            "id": uuid.uuid4(),
            "author_id": author_id,
            "title": "Une fiche de test",
            "body": "Le contenu de la fiche.",
            "subject": "mathematiques",
            "level": "primaire-1",
        }
        defaults.update(overrides)
        post = Post(**defaults)
        db_session.add(post)
        await db_session.commit()
        await db_session.refresh(post)
        return post

    return _seed
