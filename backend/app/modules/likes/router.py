import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.rate_limit import limiter, user_key
from app.modules.likes import service

router = APIRouter(prefix="/posts/{post_id}/like", tags=["likes"])


@router.post("")
@limiter.limit("20/minute", key_func=user_key)
async def toggle_like(
    request: Request,
    post_id: uuid.UUID,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await service.toggle(db, user.id, post_id)
