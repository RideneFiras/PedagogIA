import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.core.security import bearer, require_user as require_user_dep
from app.modules.posts import service
from app.modules.posts.schemas import FeedFilters, PostCreate, PostOut, PostUpdate

router = APIRouter(prefix="/posts", tags=["posts"])
# Sibling router for the author-scoped drafts endpoint. Mounted at root in
# main.py because the URL is `/me/drafts`, not `/posts/me/drafts` — drafts
# are scoped to the caller, not to a post-id.
drafts_router = APIRouter(prefix="/me", tags=["posts"])


async def optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser | None:
    """Try to identify the viewer; return None if no/invalid token.

    Used so `liked_by_me` works for logged-in users while keeping endpoints
    readable to unauthenticated visitors.
    """
    if creds is None or not creds.credentials:
        return None
    try:
        return await require_user_dep(creds)
    except Exception:
        return None


@router.get("", response_model=Page[PostOut])
@limiter.limit("60/minute")
async def list_feed(
    request: Request,
    subject: str | None = None,
    level: str | None = None,
    region: str | None = None,
    author_id: uuid.UUID | None = None,
    q: str | None = Query(default=None, min_length=1, max_length=120),
    scope: Literal["all", "contacts"] | None = Query(
        default=None,
        description=(
            "Feed scope. 'all' (default) returns the public chronological "
            "feed. 'contacts' restricts to authors the viewer follows "
            "(silently ignored for anon viewers)."
        ),
    ),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    viewer: CurrentUser | None = Depends(optional_user),
    db: AsyncSession = Depends(get_db),
) -> Page[PostOut]:
    filters = FeedFilters(
        subject=subject,
        level=level,
        region=region,
        author_id=author_id,
        q=q,
        scope=scope,
    )
    return await service.list_feed(
        db,
        filters=filters,
        limit=limit,
        offset=offset,
        viewer_id=viewer.id if viewer else None,
    )


@router.post("", response_model=PostOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute", key_func=user_key)
async def create_post(
    request: Request,
    payload: PostCreate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> PostOut:
    return await service.create(db, user.id, payload)


@router.get("/{post_id}", response_model=PostOut)
@limiter.limit("120/minute")
async def read_post(
    request: Request,
    post_id: uuid.UUID,
    viewer: CurrentUser | None = Depends(optional_user),
    db: AsyncSession = Depends(get_db),
) -> PostOut:
    return await service.read(db, post_id, viewer_id=viewer.id if viewer else None)


@router.patch("/{post_id}", response_model=PostOut)
async def update_post(
    post_id: uuid.UUID,
    payload: PostUpdate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> PostOut:
    return await service.update_own(db, user.id, post_id, payload)


@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_post(
    post_id: uuid.UUID,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await service.delete_own(db, user.id, post_id)


# ---------------------------------------------------------------------------
# GET /me/drafts — caller-only, no other-user variant. Drafts are strictly
# private; cross-user access would have to come through a future moderation
# tool and would still need an explicit policy.
# ---------------------------------------------------------------------------
@drafts_router.get("/drafts", response_model=Page[PostOut])
@limiter.limit("60/minute", key_func=user_key)
async def list_my_drafts(
    request: Request,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> Page[PostOut]:
    return await service.list_my_drafts(
        db, author_id=user.id, limit=limit, offset=offset
    )
