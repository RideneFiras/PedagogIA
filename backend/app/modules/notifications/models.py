import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


# Mirrors the Postgres enum `public.notification_kind` (see
# `backend/migrations/0008_notifications.sql`). We keep the SQLAlchemy column
# as plain `String` for the same reason `Like.kind` does: the DB and the
# Pydantic `Literal` already enforce the value set, and `native_enum=True`
# tries to re-create the type during `metadata.create_all` in tests.
NOTIFICATION_KINDS = ("like", "comment", "follow")


class Notification(Base):
    """A notification delivered to `recipient_id` from `actor_id`.

    The (recipient, actor, kind, post_id) tuple is NOT uniquely constrained at
    the DB level — the dedup logic that prevents like-toggle / kind-switch
    spam lives in `notifications.service.create` (24h lookback window). That
    decision keeps the same actor's repeated like→unlike→like flips from
    flooding the bell without losing flexibility for future event types that
    SHOULD repeat (e.g. comment notifications, which are not deduped).
    """

    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    recipient_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("profiles.id", ondelete="CASCADE"),
        nullable=False,
    )
    actor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("profiles.id", ondelete="CASCADE"),
        nullable=False,
    )
    kind: Mapped[str] = mapped_column(String, nullable=False)
    # Nullable: `follow` notifications carry no post; `like` / `comment` do.
    post_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("posts.id", ondelete="CASCADE"),
        nullable=True,
    )
    # Nullable: only `comment` notifications populate this.
    comment_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("comments.id", ondelete="CASCADE"),
        nullable=True,
    )
    # Null = unread. Set to a timestamp when the recipient acknowledges
    # (mark-as-read path or auto-mark on the notifications page).
    read_at: Mapped[datetime | None] = mapped_column(default=None)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
