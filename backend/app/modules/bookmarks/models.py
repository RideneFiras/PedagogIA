import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class Bookmark(Base):
    """Private "garder pour plus tard" save: `user_id` bookmarked `post_id`.

    Composite primary key `(user_id, post_id)` mirrors the SQL schema in
    `migrations/0010_bookmarks.sql` — one row per (user, post) pair, no
    duplicates. Re-bookmarking after a remove produces a fresh row with a new
    `created_at` (DELETE + INSERT semantics).
    """

    __tablename__ = "bookmarks"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("profiles.id", ondelete="CASCADE"),
        primary_key=True,
    )
    post_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("posts.id", ondelete="CASCADE"),
        primary_key=True,
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
