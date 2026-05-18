"""Health + /me — smallest possible smoke tests."""

from __future__ import annotations

import uuid

from tests.conftest import auth_headers


async def test_health_returns_ok(client):
    resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


async def test_me_requires_auth(client):
    resp = await client.get("/me")
    assert resp.status_code == 401


async def test_me_echoes_identity_when_authenticated(client):
    user_id = uuid.uuid4()
    resp = await client.get("/me", headers=auth_headers(user_id))
    assert resp.status_code == 200
    body = resp.json()
    assert body["id"] == str(user_id)
    assert body["role"] == "authenticated"
