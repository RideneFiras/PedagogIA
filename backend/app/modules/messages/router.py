import uuid

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.modules.messages import service
from app.modules.messages.schemas import (
    ConversationCreate,
    ConversationOut,
    MessageCreate,
    MessageOut,
    UnreadMessagesCount,
)


# Two routers under one module — same shape as `likes` / `follows`:
#   - `me_router`  → `/me/conversations*`   (caller-scoped surfaces)
#   - `router`     → `/conversations*`      (target-scoped surfaces)
#
# The split keeps the URL grammar honest: "/me/..." reads as "my caller-side
# view" (list mine, count my unread), while "/conversations/{id}/..." reads
# as "operate on this specific conversation". We mount both in `main.py`.

me_router = APIRouter(prefix="/me/conversations", tags=["messages"])
router = APIRouter(prefix="/conversations", tags=["messages"])


# ---------------------------------------------------------------------------
# Caller-scoped (/me/conversations)
# ---------------------------------------------------------------------------
@me_router.get("", response_model=Page[ConversationOut])
@limiter.limit("60/minute", key_func=user_key)
async def list_my_conversations(
    request: Request,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> Page[ConversationOut]:
    """Paged conversations for the caller, sorted by most recent activity."""
    return await service.list_conversations(
        db, user_id=user.id, limit=limit, offset=offset
    )


@me_router.get("/unread-count", response_model=UnreadMessagesCount)
@limiter.limit("120/minute", key_func=user_key)
async def my_unread_messages_count(
    request: Request,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> UnreadMessagesCount:
    """Polled by `<MessagesBell>` every 30s. Returns `{count: int}`."""
    return await service.unread_count(db, user.id)


# ---------------------------------------------------------------------------
# Target-scoped (/conversations/...)
# ---------------------------------------------------------------------------
@router.post("", response_model=ConversationOut)
@limiter.limit("30/minute", key_func=user_key)
async def create_or_get_conversation(
    request: Request,
    payload: ConversationCreate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationOut:
    """Open (or retrieve) the DM thread between the caller and `other_id`.

    Idempotent — second click on "Message" from the same profile returns the
    same conversation. 400 on self-DM, 404 if the other profile doesn't exist.
    """
    return await service.get_or_create_conversation(
        db, user_id=user.id, other_id=payload.other_id
    )


@router.get("/{conversation_id}/messages", response_model=Page[MessageOut])
@limiter.limit("120/minute", key_func=user_key)
async def list_thread_messages(
    request: Request,
    conversation_id: uuid.UUID,
    limit: int = Query(default=50, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> Page[MessageOut]:
    """Paged thread, newest-first.

    Side effect: messages received from the OTHER party are marked as read
    on every GET — the recipient's first open is the implicit ack. 404 if
    the caller isn't a participant (we DON'T 403 — leaking conversation
    existence is information disclosure).
    """
    return await service.list_messages(
        db,
        user_id=user.id,
        conversation_id=conversation_id,
        limit=limit,
        offset=offset,
    )


@router.post("/{conversation_id}/messages", response_model=MessageOut)
@limiter.limit("60/minute", key_func=user_key)
async def send_message(
    request: Request,
    conversation_id: uuid.UUID,
    payload: MessageCreate,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> MessageOut:
    """Send a message. 404 if the caller isn't a participant. The body length
    (1..4000) is validated at the Pydantic edge BEFORE the DB CHECK.
    """
    return await service.create_message(
        db,
        user_id=user.id,
        conversation_id=conversation_id,
        body=payload.body,
    )
