import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class Follow(Base):
    """Directed follow edge: `follower_id` follows `followee_id`.

    The composite primary key `(follower_id, followee_id)` mirrors the SQL
    schema in `migrations/0007_follows.sql` — one row per directed pair, no
    duplicates. Re-following after an unfollow produces a fresh row with a
    new `created_at` (DELETE + INSERT semantics).
    """

    __tablename__ = "follows"

    follower_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("profiles.id", ondelete="CASCADE"),
        primary_key=True,
    )
    followee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("profiles.id", ondelete="CASCADE"),
        primary_key=True,
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
