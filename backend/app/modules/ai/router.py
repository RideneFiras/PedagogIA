"""FastAPI routes for Smart Prep — Phase 2.A.

Two endpoints:

  POST /ai/smart-prep     auth required, 5/min/user
  GET  /ai/credits        auth required, 60/min/user

The rate-limit decorators stay declarative even though `limiter.enabled` is
flipped to False globally (see `app/main.py`). They self-document the
intended budget and re-arm cleanly once slowapi is wired back to inject
response headers.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.rate_limit import limiter, user_key
from app.modules.ai import service
from app.modules.ai.schemas import AiCreditInfo, SmartPrepRequest, SmartPrepResponse

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/credits", response_model=AiCreditInfo)
@limiter.limit("60/minute", key_func=user_key)
async def read_credits(
    request: Request,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> AiCreditInfo:
    """Return the caller's remaining Smart Prep credits.

    Frontend polls this when the modal opens so the "Il te reste X crédits"
    caption reflects the real number, not whatever was stale on the profile
    object loaded with the page.
    """
    remaining = await service.get_credits(db, user.id)
    return AiCreditInfo(credits_remaining=remaining)


@router.post("/smart-prep", response_model=SmartPrepResponse)
@limiter.limit("5/minute", key_func=user_key)
async def smart_prep(
    request: Request,
    payload: SmartPrepRequest,
    user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> SmartPrepResponse:
    """Generate a fiche / quiz / exercices block for the caller.

    Returns 402 when credits are exhausted (frontend flips to the paywall
    state). Returns 502 when the provider failed (credit refunded server-side,
    user can retry).
    """
    return await service.generate(db, user_id=user.id, payload=payload)
