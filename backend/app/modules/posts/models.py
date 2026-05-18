import uuid
from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, SmallInteger, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base


class Post(Base):
    __tablename__ = "posts"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    subject: Mapped[str | None] = mapped_column(String(80))
    level: Mapped[str | None] = mapped_column(String(40))
    # Drafts (Phase 1.5.J) — private to the author. The DB-level RLS policy
    # gates SELECT to `is_draft = false or auth.uid() = author_id`; the
    # repository also filters explicitly in the feed query (defense in depth).
    is_draft: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false", default=False)
    # First-publish moment. Null while the row is a draft. Stays in sync with
    # the moment is_draft flips True → False (see `service.update_own`).
    published_at: Mapped[datetime | None] = mapped_column(default=None)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())

    author: Mapped["Profile"] = relationship(back_populates="posts")  # type: ignore[name-defined]
    likes: Mapped[list["Like"]] = relationship(  # type: ignore[name-defined]
        back_populates="post", cascade="all, delete-orphan"
    )
    comments: Mapped[list["Comment"]] = relationship(  # type: ignore[name-defined]
        back_populates="post", cascade="all, delete-orphan"
    )
    # Eager-load attachments via selectin so feed / detail / hydrate paths never
    # trigger an async lazy load (MissingGreenlet under asyncpg). Position-ordered
    # so the composer's "first image becomes hero" convention holds without a
    # second pass in service.py.
    attachments: Mapped[list["PostAttachment"]] = relationship(
        back_populates="post",
        cascade="all, delete-orphan",
        order_by="PostAttachment.position",
        lazy="selectin",
    )


class PostAttachment(Base):
    __tablename__ = "post_attachments"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    post_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("posts.id", ondelete="CASCADE"), nullable=False
    )
    url: Mapped[str] = mapped_column(String(500), nullable=False)
    position: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    post: Mapped["Post"] = relationship(back_populates="attachments")
