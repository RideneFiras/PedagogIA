import uuid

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


def _to_out(row: dict) -> PostOut:
    post: Post = row["post"]
    attachments = [AttachmentOut.model_validate(a) for a in (post.attachments or [])]
    return PostOut(
        id=post.id,
        title=post.title,
        body=post.body,
        subject=post.subject,
        level=post.level,
        created_at=post.created_at,
        updated_at=post.updated_at,
        author=AuthorMini.model_validate(post.author),
        likes_count=row["likes_count"],
        comments_count=row["comments_count"],
        liked_by_me=row["liked_by_me"],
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
    post = Post(
        author_id=author_id,
        title=payload.title,
        body=payload.body,
        subject=payload.subject,
        level=payload.level,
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
    for field, value in data.items():
        setattr(post, field, value)
    if new_attachment_urls is not None:
        # Wipe + recreate is the simplest atomic semantics; cascade="all,
        # delete-orphan" on Post.attachments handles the deletes when we
        # reassign the collection.
        post.attachments = _attachments_from_urls(new_attachment_urls)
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
