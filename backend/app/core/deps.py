"""Shared FastAPI dependencies.

Re-exports the most-used Depends targets so routers can import from one place.
"""

from app.core.db import get_db
from app.core.security import CurrentUser, require_user

__all__ = ["get_db", "require_user", "CurrentUser"]
