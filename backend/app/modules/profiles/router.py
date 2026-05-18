import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.rate_limit import limiter, user_key
from app.modules.profiles import service
from app.modules.profiles.schemas import ProfileCreate, ProfileOut, ProfileUpdate

router = APIRouter(prefix="/profiles", tags=["profiles"])


@router.post("", response_model=ProfileOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("3/hour")
async def create_profile(
    request: Request,
    payload: ProfileCreate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    """Onboarding — called once right after first Google login."""
    profile = await service.create_for_user(db, user.id, payload)
    return ProfileOut.model_validate(profile)


@router.get("/me", response_model=ProfileOut)
async def read_my_profile(
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    profile = await service.get_or_404(db, user.id)
    return ProfileOut.model_validate(profile)


@router.patch("/me", response_model=ProfileOut)
@limiter.limit("10/minute", key_func=user_key)
async def update_my_profile(
    request: Request,
    payload: ProfileUpdate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    profile = await service.update_own(db, user.id, payload)
    return ProfileOut.model_validate(profile)


@router.get("/{profile_id}", response_model=ProfileOut)
@limiter.limit("60/minute")
async def read_profile(
    request: Request,
    profile_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    """Public — anyone (even unauthenticated) can view a teacher's profile.

    Tighten later if we want auth-only profile pages.
    """
    profile = await service.get_or_404(db, profile_id)
    return ProfileOut.model_validate(profile)
