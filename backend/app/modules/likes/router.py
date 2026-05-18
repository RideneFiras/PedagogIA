import uuid

from fastapi import APIRouter, Body, Depends, Query, Request
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser, get_db, require_user
from app.core.pagination import Page
from app.core.rate_limit import limiter, user_key
from app.core.security import bearer, require_user as require_user_dep
from app.modules.likes import service
from app.modules.likes.schemas import (
    LikePayload,
    LikeResponse,
    ReactionKind,
    ReactorOut,
)

router = APIRouter(prefix="/posts/{post_id}/like", tags=["likes"])

# Sibling router for the "who reacted" surface — Phase 1.5.D. Kept under the
# same `likes` tag because conceptually the data is the same table; only the
# read shape differs. Mounted at root `/posts/{post_id}/reactions` so the
# URL reads as a noun (the list of reactions), not a verb like `/like`.
reactors_router = APIRouter(prefix="/posts/{post_id}/reactions", tags=["likes"])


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


# ---------------------------------------------------------------------------
# Optional auth helper — matches the pattern used by `posts.router.read_post`.
# Reactor lists are public read; we don't *need* the viewer identity, but if
# we ever surface "you reacted" or "follows you" hints in the modal, the
# wiring is already here.
# ---------------------------------------------------------------------------
async def _optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser | None:
    if creds is None or not creds.credentials:
        return None
    try:
        return await require_user_dep(creds)
    except Exception:
        return None


@reactors_router.get("", response_model=Page[ReactorOut])
@limiter.limit("60/minute")
async def list_reactors(
    request: Request,
    post_id: uuid.UUID,
    kind: ReactionKind | None = Query(
        default=None,
        description=(
            "Filter by reaction kind (one of like/heart/bravo/inspiring/same/"
            "applause). Absent = return reactors across every kind."
        ),
    ),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=10_000),
    # Optional auth — endpoint is public, mirrors `GET /posts/{id}` posture.
    # The viewer identity is unused in v1 but the decoration is cheap and
    # leaves room for "Tu as réagi · …" badging later.
    _viewer: CurrentUser | None = Depends(_optional_user),
    db: AsyncSession = Depends(get_db),
) -> Page[ReactorOut]:
    return await service.list_reactors(
        db, post_id=post_id, kind=kind, limit=limit, offset=offset
    )
