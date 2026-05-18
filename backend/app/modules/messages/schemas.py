import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.posts.schemas import AuthorMini


# Mirror the DB CHECK constraint in `migrations/0009_messages.sql`. Keep the
# Pydantic edge bounds in sync with the SQL bounds so the 422 fires before
# Postgres ever sees the row.
MESSAGE_BODY_MIN_LEN = 1
MESSAGE_BODY_MAX_LEN = 4000


class MessageCreate(BaseModel):
    """Request body for `POST /conversations/{id}/messages`."""

    body: str = Field(min_length=MESSAGE_BODY_MIN_LEN, max_length=MESSAGE_BODY_MAX_LEN)


class ConversationCreate(BaseModel):
    """Request body for `POST /conversations`.

    `other_id` is the OTHER participant — the caller is always the implicit
    second participant (taken from the bearer token). The service handles the
    unordered-pair dedup (returning the existing conversation when one is
    already open between this pair).
    """

    other_id: uuid.UUID


class MessageOut(BaseModel):
    """One message on the wire. Hydrated with the sender's `AuthorMini` so the
    thread view can render avatar + name without an N+1 round trip.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    conversation_id: uuid.UUID
    sender: AuthorMini
    body: str
    read_at: datetime | None
    created_at: datetime


class ConversationOut(BaseModel):
    """One conversation row in the list / on the create-or-get response.

    `other_participant` is always the counter-party from the caller's POV
    (the caller never appears as "other"). `last_message` is the most recent
    message in the thread or `None` for a freshly-created (empty) conversation.
    `unread_count` counts unread messages NOT sent by the caller — drives the
    list-side per-conversation indicator.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    other_participant: AuthorMini
    last_message: MessageOut | None = None
    unread_count: int
    last_message_at: datetime
    created_at: datetime


class UnreadMessagesCount(BaseModel):
    """Response for `GET /me/conversations/unread-count`.

    Single field — kept as a model rather than a bare int so the same
    additive-extension argument from notifications applies here.
    """

    count: int
