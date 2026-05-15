import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.reference.data import LEVEL_IDS, SUBJECT_IDS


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


class PostCreate(PostBase):
    pass


class PostUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    body: str | None = Field(default=None, min_length=1, max_length=20_000)
    subject: str | None = Field(default=None, max_length=80)
    level: str | None = Field(default=None, max_length=40)


class AuthorMini(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    school: str | None
    avatar_url: str | None


class PostOut(PostBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    author: AuthorMini
    likes_count: int
    comments_count: int
    liked_by_me: bool
    created_at: datetime
    updated_at: datetime


class FeedFilters(BaseModel):
    """Query parameters for GET /posts."""

    subject: str | None = None
    level: str | None = None
    region: str | None = None
    author_id: uuid.UUID | None = None
    q: str | None = Field(default=None, max_length=120, description="Free-text search in title/body")
