"""Supabase token verification via the auth API.

We ask Supabase itself whether the access token is valid, rather than
verifying the JWT locally. Benefits:
  - No JWT secret to manage (avoids typos / rotation pain).
  - Works on both legacy HS256 projects and newer asymmetric-key projects.
  - Picks up revocations immediately (logout, role changes).

Trade-off: one HTTP call per request. We mitigate with a 60-second in-memory
cache keyed by SHA-256 of the token (never store the token itself).
"""

import asyncio
import hashlib
import time
import uuid
from dataclasses import dataclass
from typing import Any

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings

settings = get_settings()

bearer = HTTPBearer(auto_error=False)

# ---- in-memory cache --------------------------------------------------------
# Tiny LRU-ish: maps sha256(token) → (expiry_epoch, user_dict).
# In-process only; if you scale to multiple workers each keeps its own cache.
# Per-token TTL is short enough that revocations propagate quickly.
_CACHE_TTL_SECONDS = 60
_cache: dict[str, tuple[float, dict[str, Any]]] = {}
_cache_lock = asyncio.Lock()


@dataclass(frozen=True)
class CurrentUser:
    id: uuid.UUID
    email: str | None
    role: str


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


async def _fetch_user(token: str) -> dict[str, Any]:
    """Hit Supabase's /auth/v1/user endpoint with the access token.

    Returns the parsed user JSON on success, raises 401 on failure. Never
    logs the token (the SHA-256 hash goes to the cache, the raw value
    stays in this function's local scope only).
    """
    key = hashlib.sha256(token.encode()).hexdigest()

    # Cache lookup
    now = time.time()
    async with _cache_lock:
        cached = _cache.get(key)
        if cached and cached[0] > now:
            return cached[1]

    url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/user"
    headers = {
        "Authorization": f"Bearer {token}",
        # Supabase requires the anon key as `apikey` even when calling /auth/v1.
        "apikey": settings.SUPABASE_ANON_KEY,
    }

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(url, headers=headers)
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth provider unreachable",
        ) from exc

    if resp.status_code == 401:
        raise _unauthorized("Invalid or expired token")
    if resp.status_code != 200:
        raise _unauthorized(f"Auth check failed ({resp.status_code})")

    user = resp.json()
    # Cache and return
    async with _cache_lock:
        _cache[key] = (now + _CACHE_TTL_SECONDS, user)
        # Cheap reaper: bound cache size.
        if len(_cache) > 1024:
            for stale_key in [k for k, (exp, _) in _cache.items() if exp < now]:
                _cache.pop(stale_key, None)
    return user


async def require_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser:
    if creds is None or not creds.credentials:
        raise _unauthorized("Missing bearer token")

    user = await _fetch_user(creds.credentials)

    sub = user.get("id")
    if not sub:
        raise _unauthorized("Token has no user id")
    try:
        user_id = uuid.UUID(sub)
    except (TypeError, ValueError) as exc:
        raise _unauthorized("Token user id is not a UUID") from exc

    return CurrentUser(
        id=user_id,
        email=user.get("email"),
        role=user.get("role", "authenticated"),
    )
