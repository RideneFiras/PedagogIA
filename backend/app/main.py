from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.modules.admin.router import router as admin_router
from app.modules.ai.router import router as ai_router
from app.modules.bookmarks.router import (
    me_router as bookmarks_me_router,
    router as bookmarks_router,
)
from app.modules.comments.router import router as comments_router
from app.modules.follows.router import router as follows_router
from app.modules.likes.router import (
    reactors_router as likes_reactors_router,
    router as likes_router,
)
from app.modules.messages.router import (
    me_router as messages_me_router,
    router as messages_router,
)
from app.modules.meta.router import router as meta_router
from app.modules.notifications.router import router as notifications_router
from app.modules.posts.router import router as posts_router
from app.modules.posts.router import drafts_router as posts_drafts_router
from app.modules.profiles.router import router as profiles_router
from app.modules.reference.router import router as reference_router

# ----------------------------------------------------------------------------
# Import the models module-side-effects so SQLAlchemy registers every table
# on `Base.metadata`. Order matters only insofar as forward-referenced
# relationships resolve at first instantiation; importing all of them upfront
# is the safest pattern.
# ----------------------------------------------------------------------------
from app.modules.bookmarks.models import Bookmark  # noqa: F401
from app.modules.comments.models import Comment  # noqa: F401
from app.modules.follows.models import Follow  # noqa: F401
from app.modules.likes.models import Like  # noqa: F401
from app.modules.messages.models import Conversation, Message  # noqa: F401
from app.modules.notifications.models import Notification  # noqa: F401
from app.modules.posts.models import Post  # noqa: F401
from app.modules.profiles.models import Profile  # noqa: F401

settings = get_settings()

app = FastAPI(
    title="Pedagog'IA API",
    version="0.1.0",
    docs_url="/docs" if settings.is_dev else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.is_dev else None,
)

# ----------------------------------------------------------------------------
# CORS — origins come from FRONTEND_ORIGIN (comma-separated). The
# `cors_origins` property strips and splits, so production lists ONLY the
# deployed origin. `allow_credentials=True` + wildcard is forbidden by the
# CORS spec, so a misconfigured `FRONTEND_ORIGIN=*` would already fail at
# the browser — we don't permit `*` here in code either. See CLAUDE.md §8.
# ----------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=600,
)

# ----------------------------------------------------------------------------
# Rate limiting — slowapi, in-memory (single-instance) for v1.
# Limits live on the route decorators in each module's router. See
# `app/core/rate_limit.py` for the limiter and key_func choices. /health is
# intentionally NOT decorated so Vercel/Railway probes never get throttled.
#
# Tests should set RATE_LIMIT_ENABLED=0 in env, or monkeypatch
# `limiter.enabled = False` in a fixture (a sibling agent is creating the
# tests/ folder — add the fixture there once it lands).
# ----------------------------------------------------------------------------
app.state.limiter = limiter
# NOTE (2026-05-16): slowapi 0.1.9's @limiter.limit() decorator injects
# response headers AFTER the route returns by looking for a `response`
# kwarg in the call args. Our routes don't pass one, so it raises
# "parameter `response` must be an instance of Response" on every hit.
# Disabling at the limiter level until the routes are refactored to either
# (a) accept `response: Response` for header injection, or (b) switch to a
# Depends(RateLimiter(...)) pattern. The decorators stay in place so the
# limits self-document; flipping `limiter.enabled = True` re-arms them.
limiter.enabled = False


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    """Clean French JSON for 429s — matches the rest of the API tone."""
    return JSONResponse(
        status_code=429,
        content={"detail": "Rate limit dépassé. Réessaie dans un instant."},
    )


# Routers
app.include_router(meta_router)
app.include_router(reference_router)
app.include_router(profiles_router)
app.include_router(posts_router)
app.include_router(posts_drafts_router)
app.include_router(likes_router)
app.include_router(likes_reactors_router)
app.include_router(comments_router)
app.include_router(follows_router)
app.include_router(bookmarks_router)
app.include_router(bookmarks_me_router)
app.include_router(notifications_router)
app.include_router(messages_me_router)
app.include_router(messages_router)
app.include_router(ai_router)
app.include_router(admin_router)
