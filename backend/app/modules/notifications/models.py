import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import ENUM, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


# Mirrors the Postgres enum `public.notification_kind` (see migration 0008).
# We use postgresql.ENUM with create_type=False so SQLAlchemy emits the right
# binding cast for asyncpg (`String == enum` raises "operator does not exist"
# at runtime — that was the bug that broke follow-notifications mid-session).
# create_type=False keeps `metadata.create_all` in tests from trying to
# recreate a type that's already in the production schema.
NOTIFICATION_KINDS = ("like", "comment", "follow")
NOTIFICATION_KIND_ENUM = ENUM(
    *NOTIFICATION_KINDS,
    name="notification_kind",
    create_type=False,
    schema="public",
)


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
    kind: Mapped[str] = mapped_column(NOTIFICATION_KIND_ENUM, nullable=False)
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
    read_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
