import uuid

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page
from app.modules.profiles import repository
from app.modules.profiles.models import Profile
from app.modules.profiles.schemas import (
    ProfileCreate,
    ProfileOut,
    ProfileSearchFilters,
    ProfileUpdate,
)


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


# ---------------------------------------------------------------------------
# Social-graph hydration — Phase 1.5.E
# ---------------------------------------------------------------------------
# These helpers live here (not in `repository`) because they coordinate two
# modules: the follows counts come from `follows.repository`, the profile
# row from `profiles.repository`. Keeping the join in the service layer
# avoids a circular import (profiles → follows → profiles).
async def _hydrate_one(
    db: AsyncSession, profile: Profile, viewer_id: uuid.UUID | None
) -> ProfileOut:
    # Import here to break the profiles ↔ follows circular import at module
    # load time. Both modules need each other at runtime (follows uses
    # `profiles.service.get_or_404`; profiles wants follow counts), so the
    # late import is the clean way out.
    from app.modules.follows import repository as follows_repo

    followers = await follows_repo.followers_count(db, profile.id)
    following_n = await follows_repo.following_count(db, profile.id)
    following = False
    if viewer_id is not None and viewer_id != profile.id:
        following = await follows_repo.exists(db, viewer_id, profile.id)

    out = ProfileOut.model_validate(profile)
    return out.model_copy(
        update={
            "followers_count": followers,
            "following_count": following_n,
            "following": following,
        }
    )


async def read_with_counts(
    db: AsyncSession, profile_id: uuid.UUID, viewer_id: uuid.UUID | None
) -> ProfileOut:
    profile = await get_or_404(db, profile_id)
    return await _hydrate_one(db, profile, viewer_id)


async def search(
    db: AsyncSession,
    *,
    filters: ProfileSearchFilters,
    limit: int,
    offset: int,
    viewer_id: uuid.UUID | None,
) -> Page[ProfileOut]:
    """Phase 1.5.E — paged people-search.

    Avoids N+1 on the `following` flag by fetching the viewer's complete
    `following` set in one round trip, then doing a `in` check per row.
    Follower / following counts are still per-row (two cheap COUNTs each,
    both indexed); could be batched later if the search page becomes a hot
    surface.
    """
    from app.modules.follows import repository as follows_repo

    rows, total = await repository.search(
        db, filters=filters, limit=limit, offset=offset
    )

    viewer_following: set[uuid.UUID] = set()
    if viewer_id is not None:
        viewer_following = await follows_repo.following_ids_for(db, viewer_id)

    items: list[ProfileOut] = []
    for profile in rows:
        followers = await follows_repo.followers_count(db, profile.id)
        following_n = await follows_repo.following_count(db, profile.id)
        following = profile.id in viewer_following
        out = ProfileOut.model_validate(profile)
        items.append(
            out.model_copy(
                update={
                    "followers_count": followers,
                    "following_count": following_n,
                    "following": following,
                }
            )
        )
    return Page[ProfileOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )
