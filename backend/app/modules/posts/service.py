import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page
from app.modules.posts import repository
from app.modules.posts.models import Post, PostAttachment
from app.modules.posts.schemas import (
    AttachmentOut,
    AuthorMini,
    FeedFilters,
    PostCreate,
    PostOut,
    PostUpdate,
)
from app.modules.profiles import repository as profiles_repo


def _utcnow() -> datetime:
    return datetime.now(tz=timezone.utc)


def _to_out(row: dict) -> PostOut:
    post: Post = row["post"]
    attachments = [AttachmentOut.model_validate(a) for a in (post.attachments or [])]
    return PostOut(
        id=post.id,
        title=post.title,
        body=post.body,
        subject=post.subject,
        level=post.level,
        is_draft=post.is_draft,
        published_at=post.published_at,
        created_at=post.created_at,
        updated_at=post.updated_at,
        author=AuthorMini.model_validate(post.author),
        likes_count=row["likes_count"],
        comments_count=row["comments_count"],
        liked_by_me=row["liked_by_me"],
        # Phase 1.5.C — may be absent on legacy / drafts paths that bypass
        # `hydrate_one`; default to empty / null in that case.
        reactions_summary=row.get("reactions_summary", {}),
        my_reaction=row.get("my_reaction"),
        bookmarked_by_me=row.get("bookmarked_by_me", False),
        attachments=attachments,
    )


async def get_or_404(db: AsyncSession, post_id: uuid.UUID) -> Post:
    post = await repository.get(db, post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


def _attachments_from_urls(urls: list[str]) -> list[PostAttachment]:
    return [
        PostAttachment(url=url, position=i) for i, url in enumerate(urls)
    ]


async def create(db: AsyncSession, author_id: uuid.UUID, payload: PostCreate) -> PostOut:
    # Refuse to create a post for a user with no profile (forces onboarding first)
    author = await profiles_repo.get(db, author_id)
    if author is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Profile required before posting",
        )
    now = _utcnow()
    post = Post(
        author_id=author_id,
        title=payload.title,
        body=payload.body,
        subject=payload.subject,
        level=payload.level,
        is_draft=payload.is_draft,
        # Published immediately gets a real publish moment; drafts stay null
        # until is_draft flips to False in update_own.
        published_at=None if payload.is_draft else now,
    )
    if payload.attachment_urls:
        post.attachments = _attachments_from_urls(payload.attachment_urls)
    post = await repository.create(db, post)
    post.author = author
    row = await repository.hydrate_one(db, post, viewer_id=author_id)
    return _to_out(row)


async def update_own(
    db: AsyncSession,
    user_id: uuid.UUID,
    post_id: uuid.UUID,
    payload: PostUpdate,
) -> PostOut:
    post = await get_or_404(db, post_id)
    if post.author_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your post")
    data = payload.model_dump(exclude_unset=True)
    # Attachments are managed by replacement, not by setattr — pop before the loop.
    new_attachment_urls = data.pop("attachment_urls", None)
    # Draft transitions need a side-effect on `published_at`, so pop and
    # handle it explicitly rather than via setattr in the generic loop.
    new_is_draft = data.pop("is_draft", None)
    for field, value in data.items():
        setattr(post, field, value)
    if new_attachment_urls is not None:
        # Wipe + recreate is the simplest atomic semantics; cascade="all,
        # delete-orphan" on Post.attachments handles the deletes when we
        # reassign the collection.
        post.attachments = _attachments_from_urls(new_attachment_urls)
    if new_is_draft is not None and new_is_draft != post.is_draft:
        # True → False = publish. Stamp `published_at` once (idempotent on a
        # republish if the field was previously set).
        if post.is_draft and not new_is_draft and post.published_at is None:
            post.published_at = _utcnow()
        post.is_draft = new_is_draft
    post = await repository.save(db, post)
    row = await repository.hydrate_one(db, post, viewer_id=user_id)
    return _to_out(row)


async def delete_own(db: AsyncSession, user_id: uuid.UUID, post_id: uuid.UUID) -> None:
    post = await get_or_404(db, post_id)
    if post.author_id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your post")
    await repository.delete(db, post)


async def read(
    db: AsyncSession, post_id: uuid.UUID, viewer_id: uuid.UUID | None
) -> PostOut:
    post = await get_or_404(db, post_id)
    # Make sure author is loaded
    if post.author is None:
        await db.refresh(post, ["author"])
    row = await repository.hydrate_one(db, post, viewer_id=viewer_id)
    return _to_out(row)


async def list_feed(
    db: AsyncSession,
    *,
    filters: FeedFilters,
    limit: int,
    offset: int,
    viewer_id: uuid.UUID | None,
) -> Page[PostOut]:
    rows, total = await repository.list_feed(
        db, filters=filters, limit=limit, offset=offset, viewer_id=viewer_id
    )
    items = [_to_out(r) for r in rows]
    return Page[PostOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )


async def list_my_drafts(
    db: AsyncSession,
    *,
    author_id: uuid.UUID,
    limit: int,
    offset: int,
) -> Page[PostOut]:
    posts, total = await repository.list_my_drafts(
        db, author_id=author_id, limit=limit, offset=offset
    )
    # Drafts have no likes / comments by definition (never public), so build
    # PostOut rows directly without going through hydrate_one + counts queries.
    items: list[PostOut] = []
    for post in posts:
        attachments = [
            AttachmentOut.model_validate(a) for a in (post.attachments or [])
        ]
        items.append(
            PostOut(
                id=post.id,
                title=post.title,
                body=post.body,
                subject=post.subject,
                level=post.level,
                is_draft=post.is_draft,
                published_at=post.published_at,
                created_at=post.created_at,
                updated_at=post.updated_at,
                author=AuthorMini.model_validate(post.author),
                likes_count=0,
                comments_count=0,
                liked_by_me=False,
                # Drafts can't carry reactions (never public). Explicit empties
                # keep the wire shape uniform across feed / drafts / detail.
                reactions_summary={},
                my_reaction=None,
                # Drafts can't be bookmarked (RLS hides them on insert), so
                # always False here. Explicit for wire-shape uniformity.
                bookmarked_by_me=False,
                attachments=attachments,
            )
        )
    return Page[PostOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )
