import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.modules.posts.schemas import AuthorMini


# Source-of-truth list for notification kinds at the API edge. Mirrors the
# Postgres enum `public.notification_kind` and the frontend `NotificationKind`
# union in `frontend/types/api.ts`. Keep them in sync.
NotificationKind = Literal["like", "comment", "follow"]


class PostMini(BaseModel):
    """Just enough to render the sentence + the link target on the
    notifications page. Trimmed from `PostOut` on purpose — we don't need
    body, attachments, counts, or reactions here.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str


class NotificationOut(BaseModel):
    """One notification row, hydrated with the actor + (optionally) the post.

    The frontend renderer composes the French sentence from `kind` +
    `actor.full_name`; the backend never ships pre-rendered copy. That keeps
    i18n / phrasing tweaks one-sided (frontend-only) and matches the rest of
    the API's data-not-copy posture.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    kind: NotificationKind
    created_at: datetime
    read_at: datetime | None
    actor: AuthorMini
    # None on `follow` notifications (no post involved) and any post that has
    # been deleted out from under us. The CASCADE on `post_id` means the row
    # itself dies with the post, so in practice `post is None` only when the
    # notification was created without a post (i.e. follow).
    post: PostMini | None = None
    # First 80 chars of the comment body, for `kind == 'comment'` rows. None
    # for `like` / `follow`. Kept on the wire (vs. a second round trip to
    # `/comments/{id}`) because the notifications page renders it inline.
    comment_excerpt: str | None = None


class UnreadCount(BaseModel):
    """Response for `GET /me/notifications/unread-count`.

    Single field — kept as a model rather than a bare int so additive fields
    (e.g. a `latest_at` for "X new since you last visited") don't require a
    breaking client change later.
    """

    count: int


class MarkAllReadResponse(BaseModel):
    """Response for `POST /me/notifications/read-all`.

    `count` is how many rows just flipped from unread → read. Zero is the
    no-op case (nothing was unread).
    """

    count: int
