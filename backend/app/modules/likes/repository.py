"""Data access for likes / reactions.

Most reaction reads run from inside `posts.repository` (the per-page summary
and the viewer's own-reaction lookup), which is why this module only ships
the queries the likes router needs directly. As of Phase 1.5.D that's the
"list reactors" query that powers the "who reacted" modal.
"""

import uuid

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.modules.likes.models import Like
from app.modules.likes.schemas import ReactionKind
from app.modules.profiles.models import Profile


async def list_reactors(
    db: AsyncSession,
    *,
    post_id: uuid.UUID,
    kind: ReactionKind | None,
    limit: int,
    offset: int,
) -> tuple[list[Like], int]:
    """Reactors on a post, newest first, optionally filtered by reaction kind.

    Returns `(rows, total)` where `rows` is a list of `Like` instances with
    the related `Profile` eagerly loaded under `Like.profile` (resolved via a
    join on `Profile.id == Like.user_id`). `total` is the unpaginated count
    matching the same filter — used by `Page.has_more` upstream.

    Ordering matches Facebook's "who reacted" sheet: newest reactor first.
    """
    # We join Profile manually (Profile.id == Like.user_id) because Like
    # holds a raw `user_id` UUID, not a FK relationship. The `contains_eager`
    # pattern would require a declared relationship we don't have; instead
    # we select the tuple and let the service zip them.
    conditions = [Like.post_id == post_id]
    if kind is not None:
        conditions.append(Like.kind == kind)

    base = (
        select(Like, Profile)
        .join(Profile, Profile.id == Like.user_id)
        .where(and_(*conditions))
    )

    count_stmt = select(func.count()).select_from(base.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = base.order_by(Like.created_at.desc()).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).all()

    # Stash the joined Profile on each Like so the service / schema can read
    # `like.author` without a second round trip. SQLAlchemy doesn't have a
    # mapped relationship for this (Like.user_id is a bare UUID, not a FK to
    # profiles in the ORM), so we attach as a plain attribute.
    items: list[Like] = []
    for like, profile in rows:
        like.author = profile  # type: ignore[attr-defined]
        items.append(like)

    return items, int(total)


# Kept as a thin re-export so future likes-only reads (e.g. user history)
# have an obvious home alongside `list_reactors`. The eager joinedload helper
# below mirrors the pattern in posts.repository for symmetry.
async def get(db: AsyncSession, like_id: uuid.UUID) -> Like | None:
    stmt = select(Like).options(joinedload(Like.post)).where(Like.id == like_id)
    return (await db.execute(stmt)).scalar_one_or_none()
