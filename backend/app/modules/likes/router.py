import uuid

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.rate_limit import limiter, user_key
from app.modules.likes import service
from app.modules.likes.schemas import LikePayload, LikeResponse

router = APIRouter(prefix="/posts/{post_id}/like", tags=["likes"])


@router.post("", response_model=LikeResponse)
@limiter.limit("20/minute", key_func=user_key)
async def toggle_like(
    request: Request,
    post_id: uuid.UUID,
    # Body is optional — legacy clients POST without a body and we still want
    # the pre-1.5.C "default to plain like" semantics. `Body(default=None)`
    # makes FastAPI parse `{}` / missing body cleanly instead of returning 422.
    payload: LikePayload | None = Body(default=None),
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> LikeResponse:
    kind = payload.kind if payload is not None else "like"
    return await service.toggle(db, user.id, post_id, kind=kind)
