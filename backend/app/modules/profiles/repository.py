import uuid

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql.elements import ColumnElement

from app.modules.profiles.models import Profile
from app.modules.profiles.schemas import ProfileSearchFilters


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


async def search(
    db: AsyncSession,
    *,
    filters: ProfileSearchFilters,
    limit: int,
    offset: int,
) -> tuple[list[Profile], int]:
    """Phase 1.5.E people-search.

    Behaviour:
      - `q` matches `full_name` ILIKE `%q%` OR `school` ILIKE `%q%` (case-insensitive).
      - `subject` / `level` use the Postgres array-contains operator (`@>`) on
        the `subjects: text[]` / `levels: text[]` columns. A teacher matches
        if their array includes the given id.
      - `region` is exact (region ids are enumerated; ILIKE would be noise).
      - `school` is ILIKE — real-world school names are noisy ("École
        primaire El Manar 1" vs. "El Manar 1") so we don't insist on equality.
      - Sort: `created_at DESC` — newest profiles first. Future: rank by
        mutual-follow density once the social graph is populated.

    Returns `(rows, total)` so the service can wrap in `Page[…]`.
    """
    conditions: list[ColumnElement[bool]] = []

    if filters.q:
        pattern = f"%{filters.q}%"
        conditions.append(
            or_(
                Profile.full_name.ilike(pattern),
                Profile.school.ilike(pattern),
            )
        )
    if filters.subject:
        # `text[] @> ARRAY[$1]` — uses the GIN index `profiles_subjects_gin`.
        conditions.append(Profile.subjects.contains([filters.subject]))
    if filters.level:
        conditions.append(Profile.levels.contains([filters.level]))
    if filters.region:
        conditions.append(Profile.region == filters.region)
    if filters.school:
        conditions.append(Profile.school.ilike(f"%{filters.school}%"))

    base = select(Profile)
    if conditions:
        base = base.where(and_(*conditions))

    count_stmt = select(func.count()).select_from(base.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = base.order_by(Profile.created_at.desc()).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).scalars().all()
    return list(rows), int(total)
