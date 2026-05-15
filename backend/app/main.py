from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.modules.comments.router import router as comments_router
from app.modules.likes.router import router as likes_router
from app.modules.meta.router import router as meta_router
from app.modules.posts.router import router as posts_router
from app.modules.profiles.router import router as profiles_router
from app.modules.reference.router import router as reference_router

# ----------------------------------------------------------------------------
# Import the models module-side-effects so SQLAlchemy registers every table
# on `Base.metadata`. Order matters only insofar as forward-referenced
# relationships resolve at first instantiation; importing all of them upfront
# is the safest pattern.
# ----------------------------------------------------------------------------
from app.modules.comments.models import Comment  # noqa: F401
from app.modules.likes.models import Like  # noqa: F401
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

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=600,
)

# Routers
app.include_router(meta_router)
app.include_router(reference_router)
app.include_router(profiles_router)
app.include_router(posts_router)
app.include_router(likes_router)
app.include_router(comments_router)
