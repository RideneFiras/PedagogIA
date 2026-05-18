import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base


# Mirrors the Postgres enum `public.reaction_kind` created in
# `backend/migrations/0006_like_reactions.sql`. We stay on `String` here
# instead of `sqlalchemy.Enum(..., native_enum=True)` to avoid SQLAlchemy
# trying to (re)create the type on metadata.create_all in tests — the DB
# already enforces the value set, the Pydantic Literal enforces it on input,
# and this column reads/writes plain strings either way.
REACTION_KINDS = ("like", "heart", "bravo", "inspiring", "same", "applause")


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
    kind: Mapped[str] = mapped_column(String, nullable=False, server_default="like", default="like")
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    post: Mapped["Post"] = relationship(back_populates="likes")  # type: ignore[name-defined]
