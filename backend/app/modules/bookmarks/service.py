"""Bookmark business logic.

Idempotent toggle: a second call from a hammered button flips state cleanly
rather than stacking duplicates. 404 if the post doesn't exist or is hidden
from the caller by RLS (e.g. someone else's draft). Bookmarks are silent —
no notification is fired (per NEXT_STEPS §1.5.H privacy posture).
"""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page
from app.modules.bookmarks import repository
from app.modules.bookmarks.schemas import BookmarkToggleResponse
from app.modules.posts import repository as posts_repository
from app.modules.posts.service import _to_out, get_or_404 as get_post_or_404
from app.modules.posts.schemas import PostOut


async def toggle(
    db: AsyncSession, user_id: uuid.UUID, post_id: uuid.UUID
) -> BookmarkToggleResponse:
    """Idempotent toggle.

    - No existing row → INSERT. Result: bookmarked=True.
    - Existing row → DELETE. Result: bookmarked=False.

    Raises 404 (via `get_post_or_404`) when the post doesn't exist. RLS on
    the bookmarks table additionally gates inserts to bookmark-able posts:
    a non-author trying to bookmark someone else's draft would have already
    failed the underlying post fetch (RLS hides drafts from non-authors), so
    by the time we reach the insert path the post is known to be visible to
    the caller.
    """
    # Ensure the post exists AND is visible to the caller (RLS surface).
    await get_post_or_404(db, post_id)

    if await repository.exists(db, user_id, post_id):
        await repository.delete(db, user_id, post_id)
        return BookmarkToggleResponse(bookmarked=False)

    await repository.insert(db, user_id, post_id)
    return BookmarkToggleResponse(bookmarked=True)


async def list_for_user(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    limit: int,
    offset: int,
) -> Page[PostOut]:
    """Paged list of the caller's bookmarked posts, newest bookmarked first.

    Defensively filters drafts at the repository layer on top of the RLS
    `posts` policy, so a post that flipped back to draft after being
    bookmarked silently disappears from "Mes ressources" rather than leaking
    a private state. Each row is hydrated through `posts.repository`-style
    counts so the frontend can render full `<PostCard>` rows without a
    second pass.
    """
    rows, total = await repository.list_posts_for_user(
        db, user_id=user_id, limit=limit, offset=offset
    )

    items: list[PostOut] = []
    if rows:
        page_post_ids = [post.id for post, _ in rows]

        # Reuse the same per-page aggregations the feed path uses so the wire
        # shape is identical (counts + reactions + viewer's reaction). These
        # are bounded by `limit ≤ 50` so still effectively constant-time per
        # request.
        # Likes count + comments count come from per-post hydrate_one calls
        # here because the bookmarked set is small (≤ 50) and the alternative
        # — replicating the feed's full subquery join — is not worth the
        # complexity for this surface.
        for post, _bookmark in rows:
            row = await posts_repository.hydrate_one(db, post, viewer_id=user_id)
            # The viewer reached this list precisely BECAUSE they bookmarked
            # these posts, so `bookmarked_by_me` is trivially True. Stamp it
            # without a second round trip.
            row["bookmarked_by_me"] = True
            items.append(_to_out(row))

    return Page[PostOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )
