import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.core.security import bearer, require_user as require_user_dep
from app.modules.profiles import service
from app.modules.profiles.schemas import (
    ProfileCreate,
    ProfileOut,
    ProfileSearchFilters,
    ProfileUpdate,
)

router = APIRouter(prefix="/profiles", tags=["profiles"])


async def _optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser | None:
    """Best-effort viewer identification — None on missing / invalid token.

    Lets the people-search endpoint enrich each result with `following: bool`
    when the caller is logged in, while staying readable to anon visitors.
    """
    if creds is None or not creds.credentials:
        return None
    try:
        return await require_user_dep(creds)
    except Exception:
        return None


@router.post("", response_model=ProfileOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("3/hour")
async def create_profile(
    request: Request,
    payload: ProfileCreate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    """Onboarding — called once right after first Google login."""
    await service.create_for_user(db, user.id, payload)
    # Fresh counts (zeros for a just-created profile) — keeps the response
    # shape consistent with read/search paths even though it's a no-op here.
    return await service.read_with_counts(db, user.id, viewer_id=user.id)


# ---------------------------------------------------------------------------
# IMPORTANT — route order. `GET /profiles` (people-search) must be declared
# BEFORE `GET /profiles/{profile_id}`, otherwise FastAPI/Starlette resolves
# the static path through the dynamic one and the search endpoint becomes
# unreachable (the literal "" path is matched as a `profile_id` UUID parse
# that always 422s).
# ---------------------------------------------------------------------------
@router.get("", response_model=Page[ProfileOut])
@limiter.limit("60/minute")
async def search_profiles(
    request: Request,
    q: str | None = Query(default=None, min_length=1, max_length=120),
    subject: str | None = None,
    level: str | None = None,
    region: str | None = None,
    school: str | None = None,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    viewer: CurrentUser | None = Depends(_optional_user),
    db: AsyncSession = Depends(get_db),
) -> Page[ProfileOut]:
    """Phase 1.5.E people-search.

    Filters:
      - `q`: ILIKE match on `full_name` OR `school` (case-insensitive). 422 on
        empty string — pass nothing at all for "no query" (matches `/posts?q=`).
      - `subject` / `level`: array contains (the teacher's `subjects[]`
        contains the id). Indexed via `profiles_subjects_gin`.
      - `region`: exact match on enumerated region id.
      - `school`: ILIKE — real-world school strings are noisy.

    Newest profile first. Returns `Page[ProfileOut]` with `following` set per
    row when the caller is authenticated.
    """
    filters = ProfileSearchFilters(
        q=q, subject=subject, level=level, region=region, school=school
    )
    return await service.search(
        db,
        filters=filters,
        limit=limit,
        offset=offset,
        viewer_id=viewer.id if viewer else None,
    )


@router.get("/me", response_model=ProfileOut)
async def read_my_profile(
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    return await service.read_with_counts(db, user.id, viewer_id=user.id)


@router.patch("/me", response_model=ProfileOut)
@limiter.limit("10/minute", key_func=user_key)
async def update_my_profile(
    request: Request,
    payload: ProfileUpdate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    await service.update_own(db, user.id, payload)
    return await service.read_with_counts(db, user.id, viewer_id=user.id)


@router.get("/{profile_id}", response_model=ProfileOut)
@limiter.limit("60/minute")
async def read_profile(
    request: Request,
    profile_id: uuid.UUID,
    viewer: CurrentUser | None = Depends(_optional_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    """Public — anyone (even unauthenticated) can view a teacher's profile.

    When the caller is logged in, `following` reflects whether they currently
    follow `profile_id`; for anon callers it stays `false`.
    """
    return await service.read_with_counts(
        db, profile_id, viewer_id=viewer.id if viewer else None
    )
