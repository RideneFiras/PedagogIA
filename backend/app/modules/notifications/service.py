import logging
import uuid

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page
from app.modules.notifications import repository
from app.modules.notifications.schemas import (
    MarkAllReadResponse,
    NotificationOut,
    PostMini,
    UnreadCount,
)
from app.modules.posts.schemas import AuthorMini


logger = logging.getLogger(__name__)


# Comment excerpt length used in the dropdown / notifications page. Mirrors
# the frontend's expectation in `NotificationsList` — render the excerpt
# inline beneath the sentence rather than fetching the full comment body.
COMMENT_EXCERPT_LEN = 80


async def create(
    db: AsyncSession,
    *,
    recipient_id: uuid.UUID,
    actor_id: uuid.UUID,
    kind: str,
    post_id: uuid.UUID | None = None,
    comment_id: uuid.UUID | None = None,
) -> None:
    """Insert a notification, applying the v1 dedup rules.

    Rules:
      - Self-notify is suppressed (a user liking / commenting on their own
        post should NOT generate a bell entry).
      - `like` and `follow` are deduped within a 24h window keyed on the
        (recipient, actor, kind, post_id) tuple — covers rapid toggle /
        kind-switch / refollow churn that would otherwise spam the bell.
      - `comment` is never deduped — every comment is its own event.

    The caller (likes / comments / follows services) is expected to wrap this
    in a try/except so a notification failure NEVER blocks the underlying
    user action. We additionally log + swallow here as a belt-and-braces
    safeguard.
    """
    try:
        if actor_id == recipient_id:
            return

        if kind in ("like", "follow"):
            if await repository.exists_recent(
                db,
                recipient_id=recipient_id,
                actor_id=actor_id,
                kind=kind,
                post_id=post_id,
            ):
                return

        await repository.insert(
            db,
            recipient_id=recipient_id,
            actor_id=actor_id,
            kind=kind,
            post_id=post_id,
            comment_id=comment_id,
        )
    except Exception:
        # Notification creation must NEVER block the underlying user action.
        # Log + swallow. The caller already has its own try/except as a
        # second line of defense — see likes/comments/follows services.
        logger.exception(
            "notifications.service.create failed (recipient=%s actor=%s kind=%s)",
            recipient_id,
            actor_id,
            kind,
        )


async def list_for_recipient(
    db: AsyncSession,
    *,
    recipient_id: uuid.UUID,
    limit: int,
    offset: int,
) -> Page[NotificationOut]:
    """Paged notifications for the caller, newest first.

    The repository returns hydrated tuples (notification + actor profile +
    optional post + optional comment); we shape each one into the wire
    `NotificationOut`. `comment_excerpt` is truncated server-side so the
    frontend doesn't need to know the policy.
    """
    rows, total = await repository.list_for_recipient(
        db, recipient_id=recipient_id, limit=limit, offset=offset
    )

    items: list[NotificationOut] = []
    for notification, actor, post, comment in rows:
        excerpt: str | None = None
        if comment is not None and comment.body:
            body = comment.body.strip()
            excerpt = (
                body if len(body) <= COMMENT_EXCERPT_LEN
                else body[:COMMENT_EXCERPT_LEN].rstrip() + "…"
            )
        items.append(
            NotificationOut(
                id=notification.id,
                kind=notification.kind,  # type: ignore[arg-type]
                created_at=notification.created_at,
                read_at=notification.read_at,
                actor=AuthorMini.model_validate(actor),
                post=PostMini.model_validate(post) if post is not None else None,
                comment_excerpt=excerpt,
            )
        )

    return Page[NotificationOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )


async def unread_count(
    db: AsyncSession, recipient_id: uuid.UUID
) -> UnreadCount:
    return UnreadCount(count=await repository.unread_count(db, recipient_id))


async def mark_read(
    db: AsyncSession,
    *,
    recipient_id: uuid.UUID,
    notification_id: uuid.UUID,
) -> None:
    """Sets `read_at = now()`. 404 if the notification doesn't exist or isn't
    owned by the caller. Idempotent — marking an already-read row is a no-op.
    """
    row = await repository.mark_read(
        db, recipient_id=recipient_id, notification_id=notification_id
    )
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification introuvable.",
        )


async def mark_all_read(
    db: AsyncSession, recipient_id: uuid.UUID
) -> MarkAllReadResponse:
    """Flip every unread notification to read in one statement.

    Returns the affected count so the frontend can flash "X notifications
    marquées comme lues" if it wants — v1 just uses it to drop the bell dot.
    """
    n = await repository.mark_all_read(db, recipient_id)
    return MarkAllReadResponse(count=n)
