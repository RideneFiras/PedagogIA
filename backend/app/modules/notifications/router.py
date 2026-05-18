import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.modules.notifications import service
from app.modules.notifications.schemas import (
    MarkAllReadResponse,
    NotificationOut,
    UnreadCount,
)


# Mounted under /me/notifications because every endpoint is implicitly scoped
# to the caller — there is no surface for reading someone else's bell. Keeps
# URLs short and avoids leaking the recipient id into the path.
router = APIRouter(prefix="/me/notifications", tags=["notifications"])


@router.get("", response_model=Page[NotificationOut])
@limiter.limit("60/minute", key_func=user_key)
async def list_my_notifications(
    request: Request,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> Page[NotificationOut]:
    """Paged notifications, newest first. Default page size 20."""
    return await service.list_for_recipient(
        db, recipient_id=user.id, limit=limit, offset=offset
    )


@router.get("/unread-count", response_model=UnreadCount)
@limiter.limit("120/minute", key_func=user_key)
async def my_unread_count(
    request: Request,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> UnreadCount:
    """Poll endpoint for the sidebar bell. Limit is generous because the
    frontend polls every 30s by default — 120/min leaves headroom for tabs.
    """
    return await service.unread_count(db, user.id)


@router.post(
    "/{notification_id}/read",
    status_code=status.HTTP_204_NO_CONTENT,
)
@limiter.limit("60/minute", key_func=user_key)
async def mark_notification_read(
    request: Request,
    notification_id: uuid.UUID,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Mark a single notification as read. 404 if not owned by the caller."""
    await service.mark_read(
        db, recipient_id=user.id, notification_id=notification_id
    )


@router.post("/read-all", response_model=MarkAllReadResponse)
@limiter.limit("12/minute", key_func=user_key)
async def mark_all_notifications_read(
    request: Request,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> MarkAllReadResponse:
    """Mark every unread notification as read. Returns the count flipped."""
    return await service.mark_all_read(db, user.id)
