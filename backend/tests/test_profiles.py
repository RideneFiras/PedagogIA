"""Profile module tests.

`test_create_profile_with_levels` is the Profile.levels regression — it'll
fail with a column-not-found error if the model loses the `levels` column or
the test DB schema isn't recreated. That's the intended behavior.
"""

from __future__ import annotations

import uuid

from tests.conftest import auth_headers


# ---------------------------------------------------------------------------
# POST /profiles
# ---------------------------------------------------------------------------
async def test_create_profile_with_levels(client, make_user_id):
    """REGRESSION: levels[] must round-trip through create."""
    user_id = make_user_id()
    resp = await client.post(
        "/profiles",
        headers=auth_headers(user_id),
        json={
            "full_name": "Khadija Ben Salah",
            "school": "École primaire El Manar 1",
            "region": "tunis",
            "subjects": ["arabe", "mathematiques"],
            "levels": ["primaire-1", "primaire-2"],
            "bio": "Enseignante depuis 12 ans.",
        },
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["id"] == str(user_id)
    assert body["levels"] == ["primaire-1", "primaire-2"]
    assert body["subjects"] == ["arabe", "mathematiques"]


async def test_create_profile_rejects_unknown_subject(client, make_user_id):
    user_id = make_user_id()
    resp = await client.post(
        "/profiles",
        headers=auth_headers(user_id),
        json={
            "full_name": "Test Teacher",
            "subjects": ["not-a-real-subject"],
        },
    )
    assert resp.status_code == 422


async def test_create_profile_rejects_unknown_level(client, make_user_id):
    user_id = make_user_id()
    resp = await client.post(
        "/profiles",
        headers=auth_headers(user_id),
        json={
            "full_name": "Test Teacher",
            "levels": ["primaire-99"],
        },
    )
    assert resp.status_code == 422


async def test_create_profile_rejects_unknown_region(client, make_user_id):
    user_id = make_user_id()
    resp = await client.post(
        "/profiles",
        headers=auth_headers(user_id),
        json={
            "full_name": "Test Teacher",
            "region": "atlantide",
        },
    )
    assert resp.status_code == 422


# ---------------------------------------------------------------------------
# GET /profiles/me
# ---------------------------------------------------------------------------
async def test_get_my_profile_requires_auth(client):
    resp = await client.get("/profiles/me")
    assert resp.status_code == 401


async def test_get_my_profile_returns_404_when_no_profile(client, make_user_id):
    user_id = make_user_id()
    resp = await client.get("/profiles/me", headers=auth_headers(user_id))
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# GET /profiles/{id} — public
# ---------------------------------------------------------------------------
async def test_get_profile_by_id_public(client, seed_profile):
    """CLAUDE.md §6: `/profiles/{id}` is public — no auth required."""
    profile = await seed_profile()
    resp = await client.get(f"/profiles/{profile.id}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["id"] == str(profile.id)
    assert body["full_name"] == profile.full_name


async def test_get_profile_by_id_404_when_missing(client):
    resp = await client.get(f"/profiles/{uuid.uuid4()}")
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# PATCH /profiles/me
# ---------------------------------------------------------------------------
async def test_patch_profile_clears_levels_correctly(client, seed_profile):
    """PATCH with empty list must clear the field, not be ignored."""
    profile = await seed_profile(levels=["primaire-1", "primaire-2"])
    resp = await client.patch(
        "/profiles/me",
        headers=auth_headers(profile.id),
        json={"levels": []},
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["levels"] == []


async def test_patch_profile_updates_bio(client, seed_profile):
    profile = await seed_profile(bio=None)
    resp = await client.patch(
        "/profiles/me",
        headers=auth_headers(profile.id),
        json={"bio": "Bio mise à jour."},
    )
    assert resp.status_code == 200
    assert resp.json()["bio"] == "Bio mise à jour."
