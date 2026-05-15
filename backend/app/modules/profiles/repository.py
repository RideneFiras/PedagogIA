import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.profiles.models import Profile


async def get(db: AsyncSession, user_id: uuid.UUID) -> Profile | None:
    return await db.get(Profile, user_id)


async def list_by_ids(db: AsyncSession, ids: list[uuid.UUID]) -> list[Profile]:
    if not ids:
        return []
    result = await db.execute(select(Profile).where(Profile.id.in_(ids)))
    return list(result.scalars().all())


async def create(db: AsyncSession, profile: Profile) -> Profile:
    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return profile


async def save(db: AsyncSession, profile: Profile) -> Profile:
    await db.commit()
    await db.refresh(profile)
    return profile
