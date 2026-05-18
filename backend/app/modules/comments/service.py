import logging
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.modules.comments.models import Comment
from app.modules.comments.schemas import CommentCreate, CommentOut
from app.modules.notifications import service as notifications_service
from app.modules.posts.service import get_or_404 as get_post_or_404


logger = logging.getLogger(__name__)


def _to_out(c: Comment) -> CommentOut:
    return CommentOut.model_validate(c)


async def list_for_post(
    db: AsyncSession, post_id: uuid.UUID, limit: int, offset: int
) -> tuple[list[CommentOut], int]:
    await get_post_or_404(db, post_id)

    base = select(Comment).where(Comment.post_id == post_id)
    total = (
        await db.execute(select(Comment).where(Comment.post_id == post_id))
    ).all()
    stmt = (
        base.options(joinedload(Comment.author))
        .order_by(Comment.created_at.asc())
        .limit(limit)
        .offset(offset)
    )
    rows = (await db.execute(stmt)).scalars().all()
    return [_to_out(c) for c in rows], len(total)


async def create(
    db: AsyncSession, user_id: uuid.UUID, post_id: uuid.UUID, payload: CommentCreate
) -> CommentOut:
    # Fetch the post for both the 404 check and `post.author_id` (the
    # notification recipient).
    post = await get_post_or_404(db, post_id)
    comment = Comment(post_id=post_id, author_id=user_id, body=payload.body)
    db.add(comment)
    await db.commit()
    await db.refresh(comment, ["author"])

    # Notify the post author. Comments are NEVER deduped — every comment is
    # its own event (the dedup window in `notifications.service.create` only
    # applies to `like` / `follow`). Wrapped in try/except so a notification
    # write never blocks the comment creation response.
    try:
        await notifications_service.create(
            db,
            recipient_id=post.author_id,
            actor_id=user_id,
            kind="comment",
            post_id=post_id,
            comment_id=comment.id,
        )
    except Exception:
        logger.exception("notification on comment failed (post=%s)", post_id)

    return _to_out(comment)


async def delete_own(
    db: AsyncSession, user_id: uuid.UUID, comment_id: uuid.UUID
) -> None:
    comment = await db.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    if comment.author_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Not your comment"
        )
    await db.delete(comment)
    await db.commit()
