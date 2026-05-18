import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import ENUM, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base


# Mirrors the Postgres enum `public.reaction_kind` (see migration 0006).
# Uses postgresql.ENUM with create_type=False so SQLAlchemy emits the right
# binding cast for asyncpg. Plain `String` comparisons against this column
# raise "operator does not exist: reaction_kind = character varying" at
# runtime (same bug that broke follow-notifications via the notifications
# repo). create_type=False keeps `metadata.create_all` in tests from
# trying to recreate the production enum.
REACTION_KINDS = ("like", "heart", "bravo", "inspiring", "same", "applause")
REACTION_KIND_ENUM = ENUM(
    *REACTION_KINDS,
    name="reaction_kind",
    create_type=False,
    schema="public",
)


class Like(Base):
    __tablename__ = "likes"
    __table_args__ = (UniqueConstraint("post_id", "user_id", name="uq_likes_post_user"),)

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    post_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("posts.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    # Reaction kind — Phase 1.5.C. The DB column type is `public.reaction_kind`
    # (a Postgres enum) with a default of 'like'. From SQLAlchemy's POV it's
    # just a string; the Pydantic Literal at the API edge is the type guard.
    kind: Mapped[str] = mapped_column(
        REACTION_KIND_ENUM, nullable=False, server_default="like", default="like"
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    post: Mapped["Post"] = relationship(back_populates="likes")  # type: ignore[name-defined]
