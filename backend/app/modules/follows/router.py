import uuid

from fastapi import APIRouter, Depends, Query, Request
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.core.security import bearer, require_user as require_user_dep
from app.modules.follows import service
from app.modules.follows.schemas import FollowerOut, FollowToggleResponse

# Mounted under /profiles because every endpoint is keyed by a target profile id.
# The follow/unfollow toggle is two HTTP verbs on the same URL so an optimistic
# UI toggle reads naturally — POST = follow, DELETE = unfollow. Both are
# idempotent, so retry storms / double-tapped buttons are safe.
router = APIRouter(prefix="/profiles", tags=["follows"])


async def _optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser | None:
    if creds is None or not creds.credentials:
        return None
    try:
        return await require_user_dep(creds)
    except Exception:
        return None


@router.post("/{profile_id}/follow", response_model=FollowToggleResponse)
@limiter.limit("30/minute", key_func=user_key)
async def follow_profile(
    request: Request,
    profile_id: uuid.UUID,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> FollowToggleResponse:
    return await service.follow(db, follower_id=user.id, followee_id=profile_id)


@router.delete("/{profile_id}/follow", response_model=FollowToggleResponse)
@limiter.limit("30/minute", key_func=user_key)
async def unfollow_profile(
    request: Request,
    profile_id: uuid.UUID,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> FollowToggleResponse:
    return await service.unfollow(db, follower_id=user.id, followee_id=profile_id)


@router.get("/{profile_id}/followers", response_model=Page[FollowerOut])
@limiter.limit("60/minute")
async def list_followers(
    request: Request,
    profile_id: uuid.UUID,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    # Optional auth — public surface mirroring `GET /profiles/{id}`. The
    # viewer identity isn't surfaced in v1 but the wiring is here for future
    # "follows you back" badging.
    _viewer: CurrentUser | None = Depends(_optional_user),
    db: AsyncSession = Depends(get_db),
) -> Page[FollowerOut]:
    return await service.list_followers(
        db, profile_id=profile_id, limit=limit, offset=offset
    )


@router.get("/{profile_id}/following", response_model=Page[FollowerOut])
@limiter.limit("60/minute")
async def list_following(
    request: Request,
    profile_id: uuid.UUID,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    _viewer: CurrentUser | None = Depends(_optional_user),
    db: AsyncSession = Depends(get_db),
) -> Page[FollowerOut]:
    return await service.list_following(
        db, profile_id=profile_id, limit=limit, offset=offset
    )
