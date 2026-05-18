"""FastAPI routes for the admin panel — Phase 2.C.

Every route gates on `require_admin`, which loads the caller's profile from
the DB and 403s unless `is_admin = true`. The returned admin profile is used
to stamp the credit-grant audit row.

Routes (mounted at `/admin`):
  - GET  /admin/users                       paged list (filter via ?q=)
  - GET  /admin/users/{user_id}             single-user detail
  - POST /admin/users/{user_id}/credits     top up AI credits (audited)

There is no suspend / delete / role-edit endpoint in v1 — owner-confirmed
deferral to v1.1. The only path to set `is_admin = true` today is a manual
DB write (see `migrations/0012_admin_role.sql` for the SQL snippet).
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.admin import require_admin
from app.core.deps import get_db
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.modules.admin import service
from app.modules.admin.schemas import (
    AdminUserOut,
    CreditTopUpRequest,
    CreditTopUpResponse,
)
from app.modules.profiles.models import Profile

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users", response_model=Page[AdminUserOut])
@limiter.limit("60/minute", key_func=user_key)
async def list_admin_users(
    request: Request,
    q: str | None = Query(default=None, min_length=1, max_length=120),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    _admin: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> Page[AdminUserOut]:
    """Paged list of teachers, newest-active first.

    `q` matches full_name OR school ILIKE %q%. 422 on empty string — pass
    nothing at all for "no query" (mirrors /posts?q= and /profiles?q=).
    """
    return await service.list_users(db, q=q, limit=limit, offset=offset)


@router.get("/users/{user_id}", response_model=AdminUserOut)
@limiter.limit("60/minute", key_func=user_key)
async def get_admin_user(
    request: Request,
    user_id: uuid.UUID,
    _admin: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminUserOut:
    """Detail body for one teacher (same shape as list rows)."""
    return await service.get_user(db, user_id)


@router.post(
    "/users/{user_id}/credits", response_model=CreditTopUpResponse
)
@limiter.limit("30/minute", key_func=user_key)
async def top_up_credits(
    request: Request,
    user_id: uuid.UUID,
    payload: CreditTopUpRequest,
    admin: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> CreditTopUpResponse:
    """Grant AI credits to a teacher.

    Amount is bounded 1..100 by the schema; the audit table has a matching
    CHECK constraint. Both the credit UPDATE and the audit INSERT happen in
    the same transaction (see `repository.top_up_credits`).
    """
    return await service.top_up_credits(
        db,
        target_user_id=user_id,
        amount=payload.amount,
        granted_by=admin.id,
    )
