"""Rate limiting — slowapi (in-memory, single-instance).

Why slowapi: it's the de-facto FastAPI/Starlette rate limiter, decorator-based,
pure-Python, zero external deps for the default `memory://` backend.

Why in-memory for v1: single uvicorn process at launch — no Redis cost, no
extra moving part. When we scale to multiple workers / pods, switch
`storage_uri` to `redis://...` (only env var changes; no code).

Two key functions are exposed:

- `limiter` — the singleton `Limiter` instance. Routers import this and use
  `@limiter.limit("60/minute")` on their handlers. SlowAPI requires the
  decorated function to accept a `request: Request` parameter, which it
  inspects to extract the client identifier via `key_func`.

- `user_key` — `key_func` override for authenticated routes. Keys the
  bucket on the verified Supabase user_id rather than IP, so a shared
  egress (a school NAT) does not get a single teacher's spam to lock out
  the whole staff room. Falls back to IP if no user is attached.

`get_remote_address` from `slowapi.util` already respects `X-Forwarded-For`
when starlette parses it, which matters once we deploy behind Vercel /
Cloudflare / a reverse proxy.

Tests: import `RATE_LIMIT_ENABLED`; when False the middleware short-circuits
and decorators are no-ops. A test `conftest.py` (not yet shipped — a sibling
agent is creating the tests folder) should set the env var or monkeypatch
`limiter.enabled = False`.
"""

from __future__ import annotations

import os

from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import get_settings

settings = get_settings()

# Storage backend. Default in-memory ("memory://"). Swap to `redis://...`
# via env var when we scale horizontally.
RATE_LIMIT_STORAGE_URI = os.getenv("RATE_LIMIT_STORAGE_URI", "memory://")

# Master kill-switch — set RATE_LIMIT_ENABLED=0 in tests / local debugging.
RATE_LIMIT_ENABLED = os.getenv("RATE_LIMIT_ENABLED", "1") != "0"


def user_key(request: Request) -> str:
    """Key buckets by authenticated user_id when available, else by IP.

    We can't call `require_user` here (that would re-validate the JWT for
    every limited call). Instead we look at `request.state.user_id`, which
    routes set after their `Depends(require_user)` resolves — but to keep
    things robust without that wiring, we fall back to inspecting the raw
    Authorization header hash, and finally to IP.

    For the routes that use this key_func, the goal is "one bucket per
    authenticated teacher" — the IP fallback only kicks in for unauth'd
    clients that should not be hitting POST/PATCH routes anyway (they'll
    get a 401 from the dep, but the limiter sees the request first).
    """
    # 1. Preferred: route stashed the user id on request.state after auth.
    user_id = getattr(request.state, "user_id", None)
    if user_id:
        return f"user:{user_id}"

    # 2. Fallback: hash the bearer token (don't store the raw token).
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        import hashlib

        token_hash = hashlib.sha256(auth[7:].encode()).hexdigest()[:16]
        return f"token:{token_hash}"

    # 3. Final fallback: IP — should never realistically rate-limit a real
    # user under this branch on a user-keyed endpoint (they'd be 401'd).
    return get_remote_address(request)


limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=RATE_LIMIT_STORAGE_URI,
    enabled=RATE_LIMIT_ENABLED,
    # Headers help clients (and us) see the budget. Cheap to add.
    headers_enabled=True,
)
