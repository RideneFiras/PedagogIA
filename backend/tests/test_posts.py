"""Regression tests for the posts module.

The single highest-priority test here is `test_get_post_by_id_returns_200_with_author`
— it would have caught the lap-0 500 bug where `GET /posts/{id}` lazy-loaded
`Post.author` under asyncpg and raised `MissingGreenlet`. If that path ever
regresses to `db.get(Post, id)` without `selectinload`/`joinedload`, this test
flips from green to red.
"""

from __future__ import annotations

import uuid

from tests.conftest import auth_headers


# ---------------------------------------------------------------------------
# GET /posts/{id}
# ---------------------------------------------------------------------------
async def test_get_post_by_id_returns_200_with_author(client, seed_profile, seed_post):
    """REGRESSION: the lap-0 500 bug — eager-loaded author block must be present."""
    profile = await seed_profile()
    post = await seed_post(author_id=profile.id)

    resp = await client.get(f"/posts/{post.id}")

    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["id"] == str(post.id)
    assert body["title"] == post.title
    # The fix for the 500 lives or dies on this block: author must be eager-loaded.
    assert "author" in body
    assert body["author"]["id"] == str(profile.id)
    assert body["author"]["full_name"] == profile.full_name


async def test_get_post_by_id_404_when_missing(client):
    """Random UUID → 404 (not 500 — the bug returned 500 here too)."""
    resp = await client.get(f"/posts/{uuid.uuid4()}")
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# GET /posts (feed)
# ---------------------------------------------------------------------------
async def test_list_posts_returns_paginated_results(client, seed_profile, seed_post):
    profile = await seed_profile()
    for i in range(3):
        await seed_post(author_id=profile.id, title=f"Fiche numero {i}")

    resp = await client.get("/posts")

    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 3
    assert body["limit"] == 20
    assert body["offset"] == 0
    assert body["has_more"] is False
    assert len(body["items"]) == 3


async def test_list_posts_filters_by_subject(client, seed_profile, seed_post):
    profile = await seed_profile()
    await seed_post(author_id=profile.id, title="Fiche maths", subject="mathematiques")
    await seed_post(author_id=profile.id, title="Fiche arabe", subject="arabe")

    resp = await client.get("/posts", params={"subject": "mathematiques"})

    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 1
    assert body["items"][0]["title"] == "Fiche maths"


async def test_search_q_empty_string_rejected(client):
    """Wave-3 hardening — `?q=` (empty string) must be 422, not silently ignored."""
    resp = await client.get("/posts", params={"q": ""})
    assert resp.status_code == 422


# ---------------------------------------------------------------------------
# POST /posts
# ---------------------------------------------------------------------------
async def test_create_post_requires_auth(client):
    resp = await client.post(
        "/posts",
        json={"title": "Sans auth", "body": "Ne devrait pas passer."},
    )
    assert resp.status_code == 401


async def test_create_post_requires_profile(client, make_user_id):
    """Authenticated but no Profile row → 409 (per service.create_or_404 contract)."""
    user_id = make_user_id()
    resp = await client.post(
        "/posts",
        headers=auth_headers(user_id),
        json={"title": "Sans profil", "body": "Onboarding manquant."},
    )
    # service.create raises 409 (CONFLICT) "Profile required before posting"
    assert resp.status_code == 409


async def test_create_post_happy_path(client, seed_profile):
    profile = await seed_profile()
    resp = await client.post(
        "/posts",
        headers=auth_headers(profile.id),
        json={
            "title": "Ma première fiche",
            "body": "Contenu de la fiche.",
            "subject": "mathematiques",
            "level": "primaire-1",
        },
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["title"] == "Ma première fiche"
    assert body["author"]["id"] == str(profile.id)
    assert body["likes_count"] == 0
    assert body["comments_count"] == 0


# ---------------------------------------------------------------------------
# DELETE /posts/{id}
# ---------------------------------------------------------------------------
async def test_delete_own_post_works(client, seed_profile, seed_post):
    profile = await seed_profile()
    post = await seed_post(author_id=profile.id)

    resp = await client.delete(f"/posts/{post.id}", headers=auth_headers(profile.id))
    assert resp.status_code == 204

    # And it's gone — 404 on follow-up read.
    follow_up = await client.get(f"/posts/{post.id}")
    assert follow_up.status_code == 404


async def test_delete_others_post_forbidden(client, seed_profile, seed_post, make_user_id):
    author = await seed_profile()
    post = await seed_post(author_id=author.id)
    intruder_id = make_user_id()

    resp = await client.delete(f"/posts/{post.id}", headers=auth_headers(intruder_id))
    assert resp.status_code == 403

    # And the post still exists.
    follow_up = await client.get(f"/posts/{post.id}")
    assert follow_up.status_code == 200
