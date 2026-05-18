"""Data access for the admin module — Phase 2.C.

Two read shapes (list + detail) and one atomic write (credit top-up + audit
insert in the same transaction). All queries are parameterised text() — no
f-string SQL touches user input.

Why text() instead of ORM expressions for the list/detail queries:
  - The aggregates (post_count, last_post_at, last_active) are correlated
    subqueries that read more naturally in raw SQL than in a chain of
    `func.coalesce(... select ...)` calls.
  - The repository surface is small (two reads + one write); the readability
    win of plain SQL beats the type-safety win of the ORM here.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


# Shared SELECT block used by both list_users and get_user. Keeps the column
# list (and its aggregates) in one place so the two queries stay in sync.
_USER_SELECT_SQL = """
select
  p.id, p.full_name, p.school, p.region, p.subjects, p.levels, p.bio,
  p.avatar_url, p.ai_credits_remaining, p.is_admin,
  p.created_at, p.updated_at,
  coalesce(
    (select count(*)::int from public.posts po
       where po.author_id = p.id and po.is_draft = false),
    0
  ) as post_count,
  (
    select max(po.published_at) from public.posts po
     where po.author_id = p.id and po.is_draft = false
  ) as last_post_at,
  greatest(
    p.updated_at,
    coalesce(
      (select max(po.updated_at) from public.posts po
         where po.author_id = p.id and po.is_draft = false),
      'epoch'::timestamptz
    ),
    coalesce(
      (select max(c.created_at) from public.comments c
         where c.author_id = p.id),
      'epoch'::timestamptz
    )
  ) as last_active
from public.profiles p
"""


def _row_to_dict(row: Any) -> dict[str, Any]:
    """Convert a SQLAlchemy Row to a plain dict for Pydantic validation."""
    return dict(row._mapping)


async def list_users(
    db: AsyncSession,
    *,
    q: str | None,
    limit: int,
    offset: int,
) -> tuple[list[dict[str, Any]], int]:
    """Paged admin users list.

    `q` matches `full_name` ILIKE %q% OR `school` ILIKE %q% (case-insensitive).
    Order: `last_active DESC NULLS LAST` so the most recently active teachers
    sit at the top — the natural surface for the admin to scan.

    Returns `(rows, total)` so the service can wrap it in `Page[…]`.
    """
    params: dict[str, Any] = {"limit": limit, "offset": offset}
    where_clause = ""
    if q:
        where_clause = """
          where (p.full_name ilike :pattern or p.school ilike :pattern)
        """
        params["pattern"] = f"%{q}%"

    list_sql = (
        _USER_SELECT_SQL
        + where_clause
        + """
        order by last_active desc nulls last
        limit :limit offset :offset
        """
    )

    rows = (await db.execute(text(list_sql), params)).all()

    count_sql = (
        "select count(*)::int from public.profiles p" + where_clause
    )
    count_params = {"pattern": params["pattern"]} if q else {}
    total = (await db.execute(text(count_sql), count_params)).scalar_one()

    return [_row_to_dict(r) for r in rows], int(total)


async def get_user(
    db: AsyncSession, user_id: uuid.UUID
) -> dict[str, Any] | None:
    """Single admin user detail row. None when no profile matches."""
    sql = _USER_SELECT_SQL + " where p.id = :user_id"
    row = (await db.execute(text(sql), {"user_id": user_id})).first()
    if row is None:
        return None
    return _row_to_dict(row)


async def top_up_credits(
    db: AsyncSession,
    *,
    target_user_id: uuid.UUID,
    amount: int,
    granted_by: uuid.UUID,
) -> tuple[int, datetime]:
    """Atomic credit grant + audit insert.

    Both statements share a transaction so a successful UPDATE always pairs
    with a successful INSERT (or both roll back). Raises 404 if the target
    profile does not exist; the FastAPI router translates that to the wire.

    Returns `(credits_remaining_after, granted_at)`.
    """
    # 1. Add credits and return the post-grant balance.
    update_stmt = text(
        """
        update public.profiles
           set ai_credits_remaining = ai_credits_remaining + :amount
         where id = :target_user_id
         returning ai_credits_remaining
        """
    )
    updated = await db.execute(
        update_stmt, {"amount": amount, "target_user_id": target_user_id}
    )
    row = updated.first()
    if row is None:
        # Caller didn't pre-check existence — surface 404 cleanly.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profil introuvable.",
        )
    credits_remaining = int(row[0])

    # 2. Append-only audit row. Same transaction as the UPDATE.
    audit_stmt = text(
        """
        insert into public.admin_credit_grants
          (target_user_id, granted_by, amount)
        values
          (:target_user_id, :granted_by, :amount)
        returning created_at
        """
    )
    audit_row = (
        await db.execute(
            audit_stmt,
            {
                "target_user_id": target_user_id,
                "granted_by": granted_by,
                "amount": amount,
            },
        )
    ).first()
    granted_at: datetime = audit_row[0]  # type: ignore[index]

    await db.commit()
    return credits_remaining, granted_at
