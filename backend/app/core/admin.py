"""Admin gating — Phase 2.C.

`require_admin` is the single source of truth for the admin role check. Every
admin-only FastAPI route depends on it; no route is permitted to read
`profile.is_admin` directly and act on it. Centralising the check here means:

  - There is exactly one place to audit the gate.
  - The gate always re-reads from the database — the wire field on
    `ProfileOut` is informational only (used by the frontend to conditionally
    render the sidebar item) and is never trusted by the backend.
  - The returned `Profile` row is available to the caller for audit logging
    (e.g. `granted_by = admin.id` on the credit-grant insert).

The 403 detail is in French to match the rest of the API tone.
"""

from __future__ import annotations

from fastapi import Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.modules.profiles import repository as profiles_repository
from app.modules.profiles.models import Profile


async def require_admin(
    current_user: CurrentUser = Depends(require_user),
    db: AsyncSession = Depends(get_db),
) -> Profile:
    """Resolve the caller's profile and 403 unless `is_admin = true`.

    Loads from the database every call — we don't trust any wire field.
    Callers receive the admin profile so they can stamp audit rows
    (`granted_by = admin.id`) without a second round trip.

    Raises:
        404 — caller has no profile (not onboarded). The frontend should
              redirect to /app/onboarding long before this fires, but the
              backend stays defensive.
        403 — caller has a profile but `is_admin = false`.
    """
    profile = await profiles_repository.get(db, current_user.id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profil introuvable.",
        )
    if not profile.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Réservé aux administrateurs.",
        )
    return profile
