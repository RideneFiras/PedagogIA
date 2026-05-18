import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.reference.data import LEVEL_IDS, SUBJECT_IDS

# Phase 1.5.G — image attachments on posts. Hard-capped here so a hostile
# client can't blow up payload size or hit the storage bucket more than the
# composer allows.
MAX_ATTACHMENTS = 4
MAX_ATTACHMENT_URL_LEN = 500


class PostBase(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=1, max_length=20_000)
    subject: str | None = Field(default=None, max_length=80)
    level: str | None = Field(default=None, max_length=40)

    @field_validator("subject")
    @classmethod
    def _check_subject(cls, v: str | None) -> str | None:
        if v is not None and v not in SUBJECT_IDS:
            raise ValueError(f"Unknown subject id: {v}")
        return v

    @field_validator("level")
    @classmethod
    def _check_level(cls, v: str | None) -> str | None:
        if v is not None and v not in LEVEL_IDS:
            raise ValueError(f"Unknown level id: {v}")
        return v


def _validate_attachment_urls(urls: list[str]) -> list[str]:
    if len(urls) > MAX_ATTACHMENTS:
        raise ValueError(
            f"Too many attachments (max {MAX_ATTACHMENTS}, got {len(urls)})"
        )
    cleaned: list[str] = []
    for u in urls:
        if not isinstance(u, str) or not u.strip():
            raise ValueError("Attachment URL must be a non-empty string")
        if len(u) > MAX_ATTACHMENT_URL_LEN:
            raise ValueError(
                f"Attachment URL exceeds {MAX_ATTACHMENT_URL_LEN} chars"
            )
        cleaned.append(u)
    return cleaned


class PostCreate(PostBase):
    attachment_urls: list[str] = Field(default_factory=list)
    # Phase 1.5.J — opt-in draft creation. Default False keeps the public-by-
    # default behaviour the social MVP shipped with.
    is_draft: bool = False

    @field_validator("attachment_urls")
    @classmethod
    def _check_attachments(cls, v: list[str]) -> list[str]:
        return _validate_attachment_urls(v)


class PostUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    body: str | None = Field(default=None, min_length=1, max_length=20_000)
    subject: str | None = Field(default=None, max_length=80)
    level: str | None = Field(default=None, max_length=40)
    # `None` means "leave attachments alone"; an empty list means "remove all".
    attachment_urls: list[str] | None = None
    # `None` means "leave draft status alone"; `False` publishes a draft;
    # `True` reverts a published post to draft (allowed for the owner).
    is_draft: bool | None = None

    @field_validator("attachment_urls")
    @classmethod
    def _check_attachments(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        return _validate_attachment_urls(v)


class AuthorMini(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    school: str | None
    avatar_url: str | None


class AttachmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    url: str
    position: int


class PostOut(PostBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    author: AuthorMini
    likes_count: int
    comments_count: int
    liked_by_me: bool
    # Phase 1.5.C — reactions beyond "like". `reactions_summary` is per-kind
    # counts (`{"like": 12, "heart": 3, ...}`); `my_reaction` is the viewer's
    # current reaction kind on this post, or null if none. Both default empty
    # / null so a viewer that has no reaction reads cleanly. `liked_by_me` +
    # `likes_count` stay in the payload for backward compat with old clients.
    reactions_summary: dict[str, int] = Field(default_factory=dict)
    my_reaction: str | None = None
    # Phase 1.5.H — bookmarks. True when the viewer has saved this post to
    # their "Mes ressources" tab. Defaults to False for anon viewers (no
    # personal state to surface). Computed in the same per-page batch as
    # `liked_by_me`, single round trip across the feed page.
    bookmarked_by_me: bool = False
    attachments: list[AttachmentOut] = Field(default_factory=list)
    is_draft: bool = False
    published_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class FeedFilters(BaseModel):
    """Query parameters for GET /posts.

    Phase 1.5.E adds `scope`: `'all'` (default) returns the public feed
    unfiltered; `'contacts'` restricts to authors the viewer follows. When
    the viewer is anonymous `scope='contacts'` is silently ignored (we still
    serve a public feed rather than 401-ing, mirroring the rest of the
    optional-auth posture on this endpoint).
    """

    subject: str | None = None
    level: str | None = None
    region: str | None = None
    author_id: uuid.UUID | None = None
    q: str | None = Field(default=None, max_length=120, description="Free-text search in title/body")
    scope: Literal["all", "contacts"] | None = None
