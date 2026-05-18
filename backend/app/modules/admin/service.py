"""Admin business logic — Phase 2.C.

Thin layer over `repository`. The reason it exists at all (rather than the
router calling the repository directly) is to keep the router free of
mapping concerns — Pydantic validation happens here, the router stays a
thin auth + IO surface.
"""

from __future__ import annotations

import uuid

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page
from app.modules.admin import repository
from app.modules.admin.schemas import (
    AdminUserOut,
    CreditTopUpResponse,
)


async def list_users(
    db: AsyncSession,
    *,
    q: str | None,
    limit: int,
    offset: int,
) -> Page[AdminUserOut]:
    """Paged admin users list. See `repository.list_users` for filter semantics."""
    rows, total = await repository.list_users(db, q=q, limit=limit, offset=offset)
    items = [AdminUserOut.model_validate(r) for r in rows]
    return Page[AdminUserOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )


async def get_user(db: AsyncSession, user_id: uuid.UUID) -> AdminUserOut:
    row = await repository.get_user(db, user_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profil introuvable.",
        )
    return AdminUserOut.model_validate(row)


async def top_up_credits(
    db: AsyncSession,
    *,
    target_user_id: uuid.UUID,
    amount: int,
    granted_by: uuid.UUID,
) -> CreditTopUpResponse:
    credits_remaining, granted_at = await repository.top_up_credits(
        db,
        target_user_id=target_user_id,
        amount=amount,
        granted_by=granted_by,
    )
    return CreditTopUpResponse(
        user_id=target_user_id,
        credits_remaining=credits_remaining,
        granted_by=granted_by,
        granted_at=granted_at,
    )
