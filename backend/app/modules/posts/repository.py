"""Data access for posts.

The query in `list_feed` precomputes likes_count, comments_count, and
liked_by_me in a single round trip via subqueries / left joins — avoids N+1.
"""

import uuid

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload
from sqlalchemy.sql.elements import ColumnElement

from app.modules.comments.models import Comment
from app.modules.likes.models import Like
from app.modules.posts.models import Post
from app.modules.posts.schemas import FeedFilters
from app.modules.profiles.models import Profile


async def get(db: AsyncSession, post_id: uuid.UUID) -> Post | None:
    # eager-load author — async lazy load raises MissingGreenlet under asyncpg
    stmt = select(Post).options(joinedload(Post.author)).where(Post.id == post_id)
    return (await db.execute(stmt)).scalar_one_or_none()


async def create(db: AsyncSession, post: Post) -> Post:
    db.add(post)
    await db.commit()
    await db.refresh(post)
    return post


async def save(db: AsyncSession, post: Post) -> Post:
    await db.commit()
    await db.refresh(post)
    return post


async def delete(db: AsyncSession, post: Post) -> None:
    await db.delete(post)
    await db.commit()


def _likes_count_subq():
    return (
        select(Like.post_id, func.count(Like.id).label("c"))
        .group_by(Like.post_id)
        .subquery()
    )


def _comments_count_subq():
    return (
        select(Comment.post_id, func.count(Comment.id).label("c"))
        .group_by(Comment.post_id)
        .subquery()
    )


def _liked_by_subq(user_id: uuid.UUID):
    return (
        select(Like.post_id)
        .where(Like.user_id == user_id)
        .subquery()
    )


async def list_feed(
    db: AsyncSession,
    *,
    filters: FeedFilters,
    limit: int,
    offset: int,
    viewer_id: uuid.UUID | None,
) -> tuple[list[dict], int]:
    likes_sq = _likes_count_subq()
    comments_sq = _comments_count_subq()

    stmt = (
        select(
            Post,
            func.coalesce(likes_sq.c.c, 0).label("likes_count"),
            func.coalesce(comments_sq.c.c, 0).label("comments_count"),
        )
        .options(joinedload(Post.author))
        .join(Profile, Profile.id == Post.author_id)
        .outerjoin(likes_sq, likes_sq.c.post_id == Post.id)
        .outerjoin(comments_sq, comments_sq.c.post_id == Post.id)
    )

    # Hide drafts from the public feed. RLS already enforces this at the DB
    # level (the SELECT policy only exposes drafts to their author), but the
    # explicit predicate makes intent obvious and avoids returning the
    # author's own drafts intermixed with the public feed when they're the
    # viewer.
    conditions: list[ColumnElement[bool]] = [Post.is_draft.is_(False)]
    if filters.subject:
        conditions.append(Post.subject == filters.subject)
    if filters.level:
        conditions.append(Post.level == filters.level)
    if filters.region:
        conditions.append(Profile.region == filters.region)
    if filters.author_id:
        conditions.append(Post.author_id == filters.author_id)
    if filters.q:
        pattern = f"%{filters.q.lower()}%"
        conditions.append(
            or_(func.lower(Post.title).like(pattern), func.lower(Post.body).like(pattern))
        )
    stmt = stmt.where(and_(*conditions))

    # Total for pagination
    count_stmt = select(func.count()).select_from(stmt.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = stmt.order_by(Post.created_at.desc()).limit(limit).offset(offset)

    # Liked-by-me set, fetched once for the viewer
    liked_ids: set[uuid.UUID] = set()
    if viewer_id is not None:
        liked_sq = _liked_by_subq(viewer_id)
        ids_result = await db.execute(select(liked_sq.c.post_id))
        liked_ids = {row[0] for row in ids_result.all()}

    rows = (await db.execute(stmt)).all()

    items: list[dict] = []
    for post, likes_count, comments_count in rows:
        items.append(
            {
                "post": post,
                "likes_count": int(likes_count),
                "comments_count": int(comments_count),
                "liked_by_me": post.id in liked_ids,
            }
        )

    return items, int(total)


async def list_my_drafts(
    db: AsyncSession,
    *,
    author_id: uuid.UUID,
    limit: int,
    offset: int,
) -> tuple[list[Post], int]:
    """Author's own drafts, newest first. No counts subqueries — drafts have
    no likes / comments by definition (they were never public)."""
    base = (
        select(Post)
        .options(joinedload(Post.author))
        .where(Post.author_id == author_id, Post.is_draft.is_(True))
    )
    count_stmt = select(func.count()).select_from(base.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = base.order_by(Post.updated_at.desc()).limit(limit).offset(offset)
    posts = (await db.execute(stmt)).scalars().all()
    return list(posts), int(total)


async def hydrate_one(
    db: AsyncSession, post: Post, viewer_id: uuid.UUID | None
) -> dict:
    """Counts + liked-by-me for a single post (after create/update/get-by-id)."""
    likes_count = (
        await db.execute(select(func.count()).select_from(Like).where(Like.post_id == post.id))
    ).scalar_one()
    comments_count = (
        await db.execute(
            select(func.count()).select_from(Comment).where(Comment.post_id == post.id)
        )
    ).scalar_one()
    liked_by_me = False
    if viewer_id is not None:
        exists = (
            await db.execute(
                select(Like.id)
                .where(Like.post_id == post.id, Like.user_id == viewer_id)
                .limit(1)
            )
        ).scalar_one_or_none()
        liked_by_me = exists is not None
    # ensure author is loaded
    if post.author is None:  # pragma: no cover (joinedload usually covers it)
        await db.refresh(post, ["author"])
    return {
        "post": post,
        "likes_count": int(likes_count),
        "comments_count": int(comments_count),
        "liked_by_me": liked_by_me,
    }
