"""Data access for the follow graph.

All queries are indexed:
  - `follows_pkey` (composite PK on (follower_id, followee_id))     — exists/insert/delete
  - `follows_follower_idx` (follower_id, created_at desc)           — list_following
  - `follows_followee_idx` (followee_id, created_at desc)           — list_followers
"""

import uuid

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.follows.models import Follow
from app.modules.profiles.models import Profile


async def exists(
    db: AsyncSession, follower_id: uuid.UUID, followee_id: uuid.UUID
) -> bool:
    stmt = (
        select(Follow.follower_id)
        .where(
            and_(
                Follow.follower_id == follower_id,
                Follow.followee_id == followee_id,
            )
        )
        .limit(1)
    )
    return (await db.execute(stmt)).scalar_one_or_none() is not None


async def insert_if_missing(
    db: AsyncSession, follower_id: uuid.UUID, followee_id: uuid.UUID
) -> bool:
    """Idempotent: if the edge already exists, do nothing.

    Returns True when a new row was inserted, False when the edge already
    existed (idempotent no-op). Callers use the return value to fire the
    follow notification only on the actual insert path — re-following inside
    a session shouldn't re-notify the followee.

    We rely on the composite PK uniqueness constraint at the DB level — the
    in-Python `exists` check avoids an `IntegrityError` round trip for the
    common case (re-follow click on an already-followed profile).
    """
    if await exists(db, follower_id, followee_id):
        return False
    db.add(Follow(follower_id=follower_id, followee_id=followee_id))
    await db.commit()
    return True


async def delete_if_present(
    db: AsyncSession, follower_id: uuid.UUID, followee_id: uuid.UUID
) -> None:
    """Idempotent: silently no-op if the edge doesn't exist."""
    stmt = select(Follow).where(
        and_(
            Follow.follower_id == follower_id,
            Follow.followee_id == followee_id,
        )
    )
    row = (await db.execute(stmt)).scalar_one_or_none()
    if row is None:
        return
    await db.delete(row)
    await db.commit()


async def followers_count(db: AsyncSession, profile_id: uuid.UUID) -> int:
    stmt = select(func.count()).select_from(Follow).where(
        Follow.followee_id == profile_id
    )
    return int((await db.execute(stmt)).scalar_one())


async def following_count(db: AsyncSession, profile_id: uuid.UUID) -> int:
    stmt = select(func.count()).select_from(Follow).where(
        Follow.follower_id == profile_id
    )
    return int((await db.execute(stmt)).scalar_one())


async def list_followers(
    db: AsyncSession,
    *,
    profile_id: uuid.UUID,
    limit: int,
    offset: int,
) -> tuple[list[tuple[Profile, "Follow"]], int]:
    """People who follow `profile_id`, newest first.

    Returns `(rows, total)` where each row is `(follower_profile, follow_edge)`.
    The service layer assembles `FollowerOut` from the pair.
    """
    base = (
        select(Profile, Follow)
        .join(Follow, Follow.follower_id == Profile.id)
        .where(Follow.followee_id == profile_id)
    )
    count_stmt = select(func.count()).select_from(base.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = base.order_by(Follow.created_at.desc()).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).all()
    return [(p, f) for p, f in rows], int(total)


async def list_following(
    db: AsyncSession,
    *,
    profile_id: uuid.UUID,
    limit: int,
    offset: int,
) -> tuple[list[tuple[Profile, "Follow"]], int]:
    """People `profile_id` follows, newest first.

    Mirror of `list_followers` — same shape, opposite direction. Returns
    `(rows, total)` where each row is `(followee_profile, follow_edge)`.
    """
    base = (
        select(Profile, Follow)
        .join(Follow, Follow.followee_id == Profile.id)
        .where(Follow.follower_id == profile_id)
    )
    count_stmt = select(func.count()).select_from(base.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = base.order_by(Follow.created_at.desc()).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).all()
    return [(p, f) for p, f in rows], int(total)


async def following_ids_for(
    db: AsyncSession, follower_id: uuid.UUID
) -> set[uuid.UUID]:
    """All `followee_id`s that `follower_id` currently follows.

    Used by:
      - `posts.list_feed` for the `scope=contacts` filter (post.author_id IN
        following_ids).
      - `profiles.list` to populate `following: bool` on each search result
        in a single round trip (rather than N+1).
    """
    stmt = select(Follow.followee_id).where(Follow.follower_id == follower_id)
    rows = (await db.execute(stmt)).all()
    return {row[0] for row in rows}
