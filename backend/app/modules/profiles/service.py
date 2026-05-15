import uuid

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.profiles import repository
from app.modules.profiles.models import Profile
from app.modules.profiles.schemas import ProfileCreate, ProfileUpdate


async def get_or_404(db: AsyncSession, user_id: uuid.UUID) -> Profile:
    profile = await repository.get(db, user_id)
    if profile is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    return profile


async def create_for_user(
    db: AsyncSession, user_id: uuid.UUID, payload: ProfileCreate
) -> Profile:
    existing = await repository.get(db, user_id)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Profile already exists for this user",
        )
    profile = Profile(
        id=user_id,
        full_name=payload.full_name,
        school=payload.school,
        region=payload.region,
        subjects=payload.subjects,
        levels=payload.levels,
        bio=payload.bio,
        avatar_url=payload.avatar_url,
    )
    return await repository.create(db, profile)


async def update_own(
    db: AsyncSession, user_id: uuid.UUID, payload: ProfileUpdate
) -> Profile:
    profile = await get_or_404(db, user_id)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(profile, field, value)
    return await repository.save(db, profile)
