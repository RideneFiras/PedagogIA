from fastapi import APIRouter, Depends

from app.core.deps import CurrentUser, require_user

router = APIRouter(tags=["meta"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Liveness probe. Never reveals environment details to unauthenticated callers."""
    return {"status": "ok"}


@router.get("/me")
async def whoami(user: CurrentUser = Depends(require_user)) -> dict[str, str | None]:
    """Echoes the verified JWT identity. Useful for frontend sanity checks."""
    return {"id": str(user.id), "email": user.email, "role": user.role}
