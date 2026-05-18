import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page
from app.modules.likes import repository
from app.modules.likes.models import Like
from app.modules.likes.schemas import LikeResponse, ReactionKind, ReactorOut
from app.modules.posts.schemas import AuthorMini
from app.modules.posts.service import get_or_404 as get_post_or_404


async def _reactions_summary(db: AsyncSession, post_id: uuid.UUID) -> dict[str, int]:
    """Per-kind counts for a single post, e.g. `{'like': 12, 'heart': 3}`."""
    stmt = (
        select(Like.kind, func.count(Like.id))
        .where(Like.post_id == post_id)
        .group_by(Like.kind)
    )
    rows = (await db.execute(stmt)).all()
    return {kind: int(count) for kind, count in rows}


async def toggle(
    db: AsyncSession,
    user_id: uuid.UUID,
    post_id: uuid.UUID,
    kind: ReactionKind = "like",
) -> LikeResponse:
    """Toggle / switch a reaction. Semantics:

    - No existing row → insert with `kind`. Result: liked=True, kind=<given>.
    - Existing row, same kind → delete (toggle off). Result: liked=False, kind=None.
    - Existing row, different kind → update kind to given. Result: liked=True, kind=<given>.

    Always returns the fresh per-kind summary so the frontend can reconcile
    its optimistic state across the whole reactions cluster, not just the
    single button the user tapped.
    """
    # Ensure post exists (raises 404).
    await get_post_or_404(db, post_id)

    existing = (
        await db.execute(
            select(Like)
            .where(Like.post_id == post_id, Like.user_id == user_id)
            .limit(1)
        )
    ).scalar_one_or_none()

    if existing is None:
        like = Like(post_id=post_id, user_id=user_id, kind=kind)
        db.add(like)
        liked = True
        current_kind: ReactionKind | None = kind
    elif existing.kind == kind:
        await db.delete(existing)
        liked = False
        current_kind = None
    else:
        existing.kind = kind
        liked = True
        current_kind = kind
    await db.commit()

    summary = await _reactions_summary(db, post_id)
    total = sum(summary.values())
    return LikeResponse(
        liked=liked,
        likes_count=total,
        kind=current_kind,
        reactions_summary=summary,
    )


async def list_reactors(
    db: AsyncSession,
    *,
    post_id: uuid.UUID,
    kind: ReactionKind | None,
    limit: int,
    offset: int,
) -> Page[ReactorOut]:
    """Phase 1.5.D — powers the "who reacted" modal.

    Verifies the post exists (404 otherwise), fetches reactors newest-first,
    optionally filtered by kind, and wraps the result in `Page[ReactorOut]`.
    No auth required — reactions are public state, mirroring the public
    `GET /posts/{id}` surface.
    """
    await get_post_or_404(db, post_id)

    rows, total = await repository.list_reactors(
        db, post_id=post_id, kind=kind, limit=limit, offset=offset
    )

    items = [
        ReactorOut(
            author=AuthorMini.model_validate(row.author),  # type: ignore[attr-defined]
            kind=row.kind,  # type: ignore[arg-type]
            created_at=row.created_at,
        )
        for row in rows
    ]
    return Page[ReactorOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )
