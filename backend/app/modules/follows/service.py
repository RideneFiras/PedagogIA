import logging
import uuid

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page
from app.modules.follows import repository
from app.modules.follows.schemas import FollowerOut, FollowToggleResponse
from app.modules.notifications import service as notifications_service
from app.modules.posts.schemas import AuthorMini
from app.modules.profiles import service as profiles_service


logger = logging.getLogger(__name__)


async def _toggle_response(
    db: AsyncSession, followee_id: uuid.UUID, following: bool
) -> FollowToggleResponse:
    """Fresh counts for the target profile, post-toggle.

    Two cheap counts (both indexed) so the frontend can reconcile its
    optimistic flip without a follow-up `GET /profiles/{id}`.
    """
    followers = await repository.followers_count(db, followee_id)
    following_n = await repository.following_count(db, followee_id)
    return FollowToggleResponse(
        following=following,
        followers_count=followers,
        following_count=following_n,
    )


async def follow(
    db: AsyncSession, follower_id: uuid.UUID, followee_id: uuid.UUID
) -> FollowToggleResponse:
    """Idempotent — the second call from a hammered button is a no-op.

    400 on self-follow, 404 if the target profile doesn't exist. The DB
    `follows_no_self` CHECK is the defense-in-depth — we 400 before reaching
    it so the client gets a clean error rather than a 500-ish surface.
    """
    if follower_id == followee_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tu ne peux pas te suivre toi-même.",
        )
    # 404 if the target doesn't exist
    await profiles_service.get_or_404(db, followee_id)

    inserted = await repository.insert_if_missing(db, follower_id, followee_id)
    # Notify only on the actual insert path — idempotent no-ops shouldn't
    # re-fire the bell. The 24h dedup window in
    # `notifications.service.create` covers the follow / unfollow / refollow
    # case within a single session as a second guarantee.
    if inserted:
        try:
            await notifications_service.create(
                db,
                recipient_id=followee_id,
                actor_id=follower_id,
                kind="follow",
            )
        except Exception:
            logger.exception(
                "notification on follow failed (follower=%s followee=%s)",
                follower_id,
                followee_id,
            )
    return await _toggle_response(db, followee_id, following=True)


async def unfollow(
    db: AsyncSession, follower_id: uuid.UUID, followee_id: uuid.UUID
) -> FollowToggleResponse:
    """Idempotent — unfollowing someone you don't follow is a successful no-op.

    Same 400 / 404 contract as `follow` so the client paths are symmetric.
    """
    if follower_id == followee_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tu ne peux pas te suivre toi-même.",
        )
    await profiles_service.get_or_404(db, followee_id)

    await repository.delete_if_present(db, follower_id, followee_id)
    return await _toggle_response(db, followee_id, following=False)


async def list_followers(
    db: AsyncSession,
    *,
    profile_id: uuid.UUID,
    limit: int,
    offset: int,
) -> Page[FollowerOut]:
    """Paged list of people who follow `profile_id`, newest first.

    Public — mirrors the `GET /profiles/{id}` posture: a teacher's social
    graph is openly visible.
    """
    await profiles_service.get_or_404(db, profile_id)
    rows, total = await repository.list_followers(
        db, profile_id=profile_id, limit=limit, offset=offset
    )
    items = [
        FollowerOut(
            author=AuthorMini.model_validate(profile),
            created_at=follow_edge.created_at,
        )
        for profile, follow_edge in rows
    ]
    return Page[FollowerOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )


async def list_following(
    db: AsyncSession,
    *,
    profile_id: uuid.UUID,
    limit: int,
    offset: int,
) -> Page[FollowerOut]:
    """Paged list of people `profile_id` follows, newest first."""
    await profiles_service.get_or_404(db, profile_id)
    rows, total = await repository.list_following(
        db, profile_id=profile_id, limit=limit, offset=offset
    )
    items = [
        FollowerOut(
            author=AuthorMini.model_validate(profile),
            created_at=follow_edge.created_at,
        )
        for profile, follow_edge in rows
    ]
    return Page[FollowerOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )
