"""Data access for posts.

The query in `list_feed` precomputes likes_count, comments_count, and
liked_by_me in a single round trip via subqueries / left joins — avoids N+1.
The per-kind reactions_summary + my_reaction are computed in a second pass
across the page's post ids (one extra round trip, not N+1), then folded back
into each row.
"""

import uuid
from collections import defaultdict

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


async def _reactions_summaries_for_posts(
    db: AsyncSession, post_ids: list[uuid.UUID]
) -> dict[uuid.UUID, dict[str, int]]:
    """One round trip → `{post_id: {kind: count, ...}}` for the given page.

    Indexed by `likes_post_kind_idx (post_id, kind)`. Empty dict per post that
    has no rows is the caller's responsibility (defaults to `{}`).
    """
    if not post_ids:
        return {}
    stmt = (
        select(Like.post_id, Like.kind, func.count(Like.id))
        .where(Like.post_id.in_(post_ids))
        .group_by(Like.post_id, Like.kind)
    )
    rows = (await db.execute(stmt)).all()
    out: dict[uuid.UUID, dict[str, int]] = defaultdict(dict)
    for post_id, kind, count in rows:
        out[post_id][kind] = int(count)
    return out


async def _my_reactions_for_posts(
    db: AsyncSession, post_ids: list[uuid.UUID], viewer_id: uuid.UUID
) -> dict[uuid.UUID, str]:
    """Viewer's reaction kind per post in the page, e.g. `{post_id: 'bravo'}`.

    Posts the viewer has not reacted to are absent from the result.
    """
    if not post_ids:
        return {}
    stmt = (
        select(Like.post_id, Like.kind)
        .where(Like.user_id == viewer_id, Like.post_id.in_(post_ids))
    )
    rows = (await db.execute(stmt)).all()
    return {post_id: kind for post_id, kind in rows}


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
    # Phase 1.5.E — scope=contacts filters the feed to authors the viewer
    # follows. Imported lazily to avoid a posts ↔ follows ↔ profiles cycle at
    # module load time. Anon viewers (no `viewer_id`) silently ignore the
    # scope flag — the public feed is still served rather than an empty list.
    if filters.scope == "contacts" and viewer_id is not None:
        from app.modules.follows.models import Follow

        following_subq = (
            select(Follow.followee_id)
            .where(Follow.follower_id == viewer_id)
            .subquery()
        )
        conditions.append(Post.author_id.in_(select(following_subq.c.followee_id)))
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

    # One extra round trip each for reactions_summary + my_reaction, keyed by
    # the actual page's post ids (NOT the whole feed). Cheap relative to the
    # main feed query and bounded by `limit ≤ 50`.
    page_post_ids = [post.id for post, _, _ in rows]
    summaries = await _reactions_summaries_for_posts(db, page_post_ids)
    my_reactions = (
        await _my_reactions_for_posts(db, page_post_ids, viewer_id)
        if viewer_id is not None
        else {}
    )
    # Phase 1.5.H — bookmarked_by_me per row. One round trip across the
    # page's post ids (no N+1), keyed by `bookmarks_user_idx`. Lazy import
    # to avoid a posts ↔ bookmarks cycle at module load.
    bookmarked_ids: set[uuid.UUID] = set()
    if viewer_id is not None and page_post_ids:
        from app.modules.bookmarks import repository as bookmarks_repository

        bookmarked_ids = await bookmarks_repository.bookmarked_ids_for(
            db, viewer_id, page_post_ids
        )

    items: list[dict] = []
    for post, likes_count, comments_count in rows:
        items.append(
            {
                "post": post,
                "likes_count": int(likes_count),
                "comments_count": int(comments_count),
                "liked_by_me": post.id in liked_ids,
                "reactions_summary": summaries.get(post.id, {}),
                "my_reaction": my_reactions.get(post.id),
                "bookmarked_by_me": post.id in bookmarked_ids,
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
    """Counts + liked-by-me + reactions for a single post (after create/update/get-by-id)."""
    likes_count = (
        await db.execute(select(func.count()).select_from(Like).where(Like.post_id == post.id))
    ).scalar_one()
    comments_count = (
        await db.execute(
            select(func.count()).select_from(Comment).where(Comment.post_id == post.id)
        )
    ).scalar_one()

    # Per-kind reactions summary (single aggregation, single row trip).
    summary_stmt = (
        select(Like.kind, func.count(Like.id))
        .where(Like.post_id == post.id)
        .group_by(Like.kind)
    )
    summary_rows = (await db.execute(summary_stmt)).all()
    reactions_summary = {kind: int(count) for kind, count in summary_rows}

    liked_by_me = False
    my_reaction: str | None = None
    if viewer_id is not None:
        my_row = (
            await db.execute(
                select(Like.kind)
                .where(Like.post_id == post.id, Like.user_id == viewer_id)
                .limit(1)
            )
        ).scalar_one_or_none()
        if my_row is not None:
            liked_by_me = True
            my_reaction = my_row
    # Phase 1.5.H — single-row bookmarked_by_me check. Lazy import to avoid
    # a posts ↔ bookmarks cycle at module load.
    bookmarked_by_me = False
    if viewer_id is not None:
        from app.modules.bookmarks import repository as bookmarks_repository

        bookmarked_by_me = await bookmarks_repository.exists(
            db, viewer_id, post.id
        )
    # ensure author is loaded
    if post.author is None:  # pragma: no cover (joinedload usually covers it)
        await db.refresh(post, ["author"])
    return {
        "post": post,
        "likes_count": int(likes_count),
        "comments_count": int(comments_count),
        "liked_by_me": liked_by_me,
        "reactions_summary": reactions_summary,
        "my_reaction": my_reaction,
        "bookmarked_by_me": bookmarked_by_me,
    }
