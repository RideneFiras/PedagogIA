from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import get_settings

settings = get_settings()

# Detect the Supabase transaction pooler (port 6543, host *.pooler.supabase.com).
# It runs PgBouncer in transaction mode, which forbids prepared statements —
# asyncpg uses them by default, so we have to turn the cache off explicitly.
_is_pooler = "pooler.supabase.com" in settings.DATABASE_URL or ":6543/" in settings.DATABASE_URL

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
    connect_args=(
        {
            "statement_cache_size": 0,
            "prepared_statement_cache_size": 0,
        }
        if _is_pooler
        else {}
    ),
)

SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


class Base(DeclarativeBase):
    """Common declarative base for every module's ORM models."""


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
