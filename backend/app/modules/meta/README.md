# Module — Meta

## Purpose
Cross-cutting endpoints that don't belong to any feature: liveness probe + identity echo.

## Public surface

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | – | `{"status": "ok"}` — for uptime monitors |
| GET | `/me` | required | Echoes the verified user `{id, email, role}` — useful for frontend sanity checks |

## Dependencies
- `app.core.deps.require_user` for `/me`

## Conventions / gotchas
- `/health` must NEVER expose env details, version info, secrets, or DB status. Liveness only.
- `/me` returns the JWT-verified user, NOT the profile — for the full profile use `/profiles/me`.
