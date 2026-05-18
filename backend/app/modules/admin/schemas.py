"""Pydantic schemas for the admin panel — Phase 2.C.

Three shapes:

- `AdminUserOut` — one row of the admin users list / one detail body. Extends
  the basic profile fields with three computed aggregates: `post_count`,
  `last_post_at`, `last_active`. These are cheap subqueries — see
  `app.modules.admin.repository.list_users` for the join shape.

- `CreditTopUpRequest` — body of POST /admin/users/{id}/credits. Bounded to
  1..100 to prevent gross mistakes; the audit table has a matching CHECK
  constraint so a buggy client also can't slip a 0 / negative / 10k through.

- `CreditTopUpResponse` — what the same endpoint returns. Reflects the new
  `credits_remaining` plus the admin's identity and timestamp so the frontend
  can render an inline "Crédits ajoutés par X à HH:MM" banner without a
  second round trip.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AdminUserOut(BaseModel):
    """One row in the admin users table + the detail body.

    Mirrors a subset of `ProfileOut` plus three computed aggregates.
    `model_config.from_attributes` lets us hydrate directly from a SQLAlchemy
    row-mapping returned by the repository.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    school: str | None = None
    region: str | None = None
    subjects: list[str] = Field(default_factory=list)
    levels: list[str] = Field(default_factory=list)
    bio: str | None = None
    avatar_url: str | None = None
    ai_credits_remaining: int = 5
    is_admin: bool = False
    created_at: datetime
    updated_at: datetime
    # Aggregates computed by repository.list_users / repository.get_user.
    # `post_count` excludes drafts (the public surface count, matches what
    # the teacher's own profile page shows).
    post_count: int = 0
    last_post_at: datetime | None = None
    # max(profiles.updated_at, latest post.updated_at, latest comment.updated_at).
    # Drives the "Dernière activité" column / table sort.
    last_active: datetime | None = None


class CreditTopUpRequest(BaseModel):
    """Body of POST /admin/users/{user_id}/credits.

    Bounded 1..100 — generous enough for a quarterly free-tier refill, tight
    enough that a stray keystroke can't grant a user a thousand credits.
    """

    amount: int = Field(ge=1, le=100)


class CreditTopUpResponse(BaseModel):
    """Response of POST /admin/users/{user_id}/credits.

    `credits_remaining` is the post-grant value so the frontend can replace
    the counter optimistically without recomputing it locally.
    """

    user_id: uuid.UUID
    credits_remaining: int
    granted_by: uuid.UUID
    granted_at: datetime
