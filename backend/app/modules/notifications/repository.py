"""Data access for in-app notifications.

All queries are indexed:
  - `notifications_recipient_idx (recipient_id, created_at desc)` — list_for_recipient
  - `notifications_recipient_unread_idx (recipient_id) where read_at is null` — unread_count
  - `notifications_pkey (id)` — mark_read / get
"""

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import and_, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.comments.models import Comment
from app.modules.notifications.models import Notification
from app.modules.posts.models import Post
from app.modules.profiles.models import Profile


# Dedup window for kinds where rapid repeats are user-hostile noise (`like`,
# `follow`). Comments are never deduped — every comment is its own event.
DEDUP_WINDOW = timedelta(hours=24)


def _utcnow() -> datetime:
    return datetime.now(tz=timezone.utc)


async def exists_recent(
    db: AsyncSession,
    *,
    recipient_id: uuid.UUID,
    actor_id: uuid.UUID,
    kind: str,
    post_id: uuid.UUID | None,
) -> bool:
    """Has this (recipient, actor, kind, post_id) tuple been notified in the
    last `DEDUP_WINDOW`?

    Used to suppress like-toggle / kind-switch spam (Khadija likes, unlikes,
    re-likes 4 times in 30s → only ONE notification fires) and follow flip
    spam (follow / unfollow / refollow in a session → one notification).
    """
    since = _utcnow() - DEDUP_WINDOW
    conditions = [
        Notification.recipient_id == recipient_id,
        Notification.actor_id == actor_id,
        Notification.kind == kind,
        Notification.created_at >= since,
    ]
    if post_id is None:
        conditions.append(Notification.post_id.is_(None))
    else:
        conditions.append(Notification.post_id == post_id)
    stmt = select(Notification.id).where(and_(*conditions)).limit(1)
    return (await db.execute(stmt)).scalar_one_or_none() is not None


async def insert(
    db: AsyncSession,
    *,
    recipient_id: uuid.UUID,
    actor_id: uuid.UUID,
    kind: str,
    post_id: uuid.UUID | None,
    comment_id: uuid.UUID | None,
) -> Notification:
    row = Notification(
        recipient_id=recipient_id,
        actor_id=actor_id,
        kind=kind,
        post_id=post_id,
        comment_id=comment_id,
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return row


async def list_for_recipient(
    db: AsyncSession,
    *,
    recipient_id: uuid.UUID,
    limit: int,
    offset: int,
) -> tuple[list[tuple[Notification, Profile, Post | None, Comment | None]], int]:
    """Paged notifications for `recipient_id`, newest first.

    Returns `(rows, total)` where each row is the tuple
    `(notification, actor_profile, post_or_None, comment_or_None)`. We
    LEFT JOIN posts + comments because they're nullable per kind.
    """
    base = (
        select(Notification, Profile, Post, Comment)
        .join(Profile, Profile.id == Notification.actor_id)
        .outerjoin(Post, Post.id == Notification.post_id)
        .outerjoin(Comment, Comment.id == Notification.comment_id)
        .where(Notification.recipient_id == recipient_id)
    )

    count_stmt = (
        select(func.count())
        .select_from(Notification)
        .where(Notification.recipient_id == recipient_id)
    )
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = base.order_by(Notification.created_at.desc()).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).all()
    return [(n, p, post, comment) for n, p, post, comment in rows], int(total)


async def unread_count(db: AsyncSession, recipient_id: uuid.UUID) -> int:
    """Count of rows where `read_at IS NULL` — backed by the partial index."""
    stmt = (
        select(func.count())
        .select_from(Notification)
        .where(
            and_(
                Notification.recipient_id == recipient_id,
                Notification.read_at.is_(None),
            )
        )
    )
    return int((await db.execute(stmt)).scalar_one())


async def get_for_recipient(
    db: AsyncSession, *, recipient_id: uuid.UUID, notification_id: uuid.UUID
) -> Notification | None:
    """Fetch a single notification, scoped to its recipient (404-safe)."""
    stmt = (
        select(Notification)
        .where(
            and_(
                Notification.id == notification_id,
                Notification.recipient_id == recipient_id,
            )
        )
        .limit(1)
    )
    return (await db.execute(stmt)).scalar_one_or_none()


async def mark_read(
    db: AsyncSession, *, recipient_id: uuid.UUID, notification_id: uuid.UUID
) -> Notification | None:
    """Set `read_at = now()` if not already set. Returns the (refreshed) row
    on success, None if the row doesn't exist / isn't owned by the recipient.

    Idempotent — calling on an already-read row returns the row unchanged
    (no second timestamp write).
    """
    row = await get_for_recipient(
        db, recipient_id=recipient_id, notification_id=notification_id
    )
    if row is None:
        return None
    if row.read_at is None:
        row.read_at = _utcnow()
        await db.commit()
        await db.refresh(row)
    return row


async def mark_all_read(db: AsyncSession, recipient_id: uuid.UUID) -> int:
    """Bulk-mark every unread row as read. Returns the number of rows that
    flipped (0 if nothing was unread).
    """
    stmt = (
        update(Notification)
        .where(
            and_(
                Notification.recipient_id == recipient_id,
                Notification.read_at.is_(None),
            )
        )
        .values(read_at=_utcnow())
    )
    result = await db.execute(stmt)
    await db.commit()
    # SQLAlchemy's `Result.rowcount` for an UPDATE returns the affected count.
    return int(result.rowcount or 0)
