import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.likes.models import Like
from app.modules.posts.service import get_or_404 as get_post_or_404


async def toggle(db: AsyncSession, user_id: uuid.UUID, post_id: uuid.UUID) -> dict:
    """Like if not liked, unlike if liked. Returns the new state + counts."""
    # Ensure post exists (raises 404)
    await get_post_or_404(db, post_id)

    existing = (
        await db.execute(
            select(Like)
            .where(Like.post_id == post_id, Like.user_id == user_id)
            .limit(1)
        )
    ).scalar_one_or_none()

    if existing is None:
        like = Like(post_id=post_id, user_id=user_id)
        db.add(like)
        liked = True
    else:
        await db.delete(existing)
        liked = False
    await db.commit()

    # Fresh count
    count_result = await db.execute(
        select(Like).where(Like.post_id == post_id)
    )
    count = len(count_result.scalars().all())
    return {"liked": liked, "likes_count": count}
