import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.modules.comments import service
from app.modules.comments.schemas import CommentCreate, CommentOut

router = APIRouter(tags=["comments"])


@router.get("/posts/{post_id}/comments", response_model=Page[CommentOut])
async def list_comments(
    post_id: uuid.UUID,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    db: AsyncSession = Depends(get_db),
) -> Page[CommentOut]:
    items, total = await service.list_for_post(db, post_id, limit, offset)
    return Page[CommentOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )


@router.post(
    "/posts/{post_id}/comments",
    response_model=CommentOut,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute", key_func=user_key)
async def create_comment(
    request: Request,
    post_id: uuid.UUID,
    payload: CommentCreate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> CommentOut:
    return await service.create(db, user.id, post_id, payload)


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    comment_id: uuid.UUID,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await service.delete_own(db, user.id, comment_id)
