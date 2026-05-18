import uuid

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.modules.bookmarks import service
from app.modules.bookmarks.schemas import BookmarkToggleResponse
from app.modules.posts.schemas import PostOut


# Toggle is mounted under `/posts/{post_id}/bookmark` because the action is
# scoped to a post id (mirrors `/posts/{id}/like`). The listing surface lives
# under `/me/bookmarks` — caller-scoped, no other-user variant exists because
# bookmarks are private.
router = APIRouter(prefix="/posts/{post_id}/bookmark", tags=["bookmarks"])
me_router = APIRouter(prefix="/me", tags=["bookmarks"])


@router.post("", response_model=BookmarkToggleResponse)
@limiter.limit("30/minute", key_func=user_key)
async def toggle_bookmark(
    request: Request,
    post_id: uuid.UUID,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> BookmarkToggleResponse:
    return await service.toggle(db, user.id, post_id)


@me_router.get("/bookmarks", response_model=Page[PostOut])
@limiter.limit("60/minute", key_func=user_key)
async def list_my_bookmarks(
    request: Request,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> Page[PostOut]:
    return await service.list_for_user(
        db, user_id=user.id, limit=limit, offset=offset
    )
