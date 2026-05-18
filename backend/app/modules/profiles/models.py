import uuid
from datetime import datetime

from sqlalchemy import Boolean, SmallInteger, String, Text, func, text
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base


class Profile(Base):
    """One row per authenticated teacher.

    `id` matches `auth.users.id` so the JWT `sub` maps directly to a profile row.
    """

    __tablename__ = "profiles"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    school: Mapped[str | None] = mapped_column(String(160))
    region: Mapped[str | None] = mapped_column(String(80))
    subjects: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False, default=list)
    levels: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False, default=list)
    bio: Mapped[str | None] = mapped_column(Text)
    avatar_url: Mapped[str | None] = mapped_column(Text)
    # Phase 2.A — Smart Prep free-tier quota. Default 5, decremented atomically
    # by `ai.service.generate` on each successful call (refunded on provider
    # failure). Column added in migration `0011_ai_credits.sql`.
    ai_credits_remaining: Mapped[int] = mapped_column(
        SmallInteger, nullable=False, server_default="5"
    )
    # Phase 2.C — admin role flag. Source of truth for the FastAPI
    # `require_admin` dependency and for conditional rendering of the
    # "Administration" sidebar item on the frontend. The PATCH /profiles/me
    # schema EXCLUDES this field — the only way to flip it is direct DB write
    # (or, later, a v1.1 admin-only endpoint behind `require_admin`).
    is_admin: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())

    posts: Mapped[list["Post"]] = relationship(  # type: ignore[name-defined]  # forward ref
        back_populates="author", cascade="all, delete-orphan"
    )
