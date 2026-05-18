"""Data access for bookmarks.

All queries are indexed:
  - `bookmarks_pkey` (composite PK on (user_id, post_id))  — exists/insert/delete
  - `bookmarks_user_idx` (user_id, created_at desc)        — list_for_user
"""

import uuid

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.modules.bookmarks.models import Bookmark
from app.modules.posts.models import Post


async def exists(
    db: AsyncSession, user_id: uuid.UUID, post_id: uuid.UUID
) -> bool:
    stmt = (
        select(Bookmark.user_id)
        .where(
            and_(
                Bookmark.user_id == user_id,
                Bookmark.post_id == post_id,
            )
        )
        .limit(1)
    )
    return (await db.execute(stmt)).scalar_one_or_none() is not None


async def insert(db: AsyncSession, user_id: uuid.UUID, post_id: uuid.UUID) -> None:
    """Insert a (user, post) bookmark. Caller has already verified absence."""
    db.add(Bookmark(user_id=user_id, post_id=post_id))
    await db.commit()


async def delete(db: AsyncSession, user_id: uuid.UUID, post_id: uuid.UUID) -> None:
    """Delete a (user, post) bookmark. Caller has already verified presence."""
    stmt = select(Bookmark).where(
        and_(
            Bookmark.user_id == user_id,
            Bookmark.post_id == post_id,
        )
    )
    row = (await db.execute(stmt)).scalar_one_or_none()
    if row is None:
        return
    await db.delete(row)
    await db.commit()


async def list_posts_for_user(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    limit: int,
    offset: int,
) -> tuple[list[tuple[Post, "Bookmark"]], int]:
    """Bookmarked posts for `user_id`, newest-bookmarked first.

    Returns `(rows, total)` where each row is `(post, bookmark_edge)`. The
    bookmark edge is surfaced so the service can use `bookmark.created_at`
    for ordering hints if needed (the SQL already sorts by it).

    Drafts are filtered out defensively here on top of the RLS posts policy
    (`is_draft = false or auth.uid() = author_id`). Bookmarking a draft is
    structurally prevented at insert time (RLS hides drafts from non-authors),
    but if an author bookmarks their own post and later reverts it to a draft,
    this filter ensures the "Mes ressources" tab doesn't expose a private
    draft state in the bookmarks list.
    """
    base = (
        select(Post, Bookmark)
        .options(joinedload(Post.author))
        .join(Bookmark, Bookmark.post_id == Post.id)
        .where(
            and_(
                Bookmark.user_id == user_id,
                Post.is_draft.is_(False),
            )
        )
    )

    count_stmt = select(func.count()).select_from(base.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = base.order_by(Bookmark.created_at.desc()).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).all()
    return [(p, b) for p, b in rows], int(total)


async def bookmarked_ids_for(
    db: AsyncSession, user_id: uuid.UUID, post_ids: list[uuid.UUID]
) -> set[uuid.UUID]:
    """Subset of `post_ids` that `user_id` has bookmarked.

    Used by `posts.repository.list_feed` to populate `bookmarked_by_me` per
    row in a single round trip (no N+1). Empty input → empty set, no query.
    """
    if not post_ids:
        return set()
    stmt = (
        select(Bookmark.post_id)
        .where(
            and_(
                Bookmark.user_id == user_id,
                Bookmark.post_id.in_(post_ids),
            )
        )
    )
    rows = (await db.execute(stmt)).all()
    return {row[0] for row in rows}
