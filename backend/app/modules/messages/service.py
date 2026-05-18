"""Business logic for direct messages.

The service layer is the one place that:
  - Resolves `participant_a` / `participant_b` ordering on insert (we sort by
    UUID so the row stays predictable, even though the unique-pair index
    accepts any order).
  - Hydrates `other_participant` from the caller's POV (the caller never
    appears as "other").
  - Performs the "mark received messages as read" side-effect on every
    `list_messages` call — the recipient's first GET on a thread flips every
    unread row from the OTHER party. This is the same Messenger pattern used
    by many chat apps; it avoids a separate explicit "mark read" round trip.
"""

import uuid

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page
from app.modules.messages import repository
from app.modules.messages.models import Conversation, Message
from app.modules.messages.schemas import (
    ConversationOut,
    MessageOut,
    UnreadMessagesCount,
)
from app.modules.posts.schemas import AuthorMini
from app.modules.profiles.models import Profile


def _other_id(conversation: Conversation, viewer_id: uuid.UUID) -> uuid.UUID:
    if conversation.participant_a == viewer_id:
        return conversation.participant_b
    return conversation.participant_a


def _message_out(message: Message, sender: Profile) -> MessageOut:
    return MessageOut(
        id=message.id,
        conversation_id=message.conversation_id,
        sender=AuthorMini.model_validate(sender),
        body=message.body,
        read_at=message.read_at,
        created_at=message.created_at,
    )


async def _conversation_to_out(
    db: AsyncSession, conversation: Conversation, viewer_id: uuid.UUID
) -> ConversationOut:
    """Hydrate a single conversation row from `viewer_id`'s POV."""
    other_id = _other_id(conversation, viewer_id)
    other = await repository.get_profile(db, other_id)
    if other is None:
        # Defensive — the FK cascade should make this unreachable. 404 keeps
        # the surface honest if it ever happens (deleted profile race).
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation introuvable.",
        )
    latest = await repository.latest_message(db, conversation.id)
    last_msg_out: MessageOut | None = None
    if latest is not None:
        m, sender = latest
        last_msg_out = _message_out(m, sender)
    unread = await repository.unread_count_in_conversation(
        db, conversation_id=conversation.id, user_id=viewer_id
    )
    return ConversationOut(
        id=conversation.id,
        other_participant=AuthorMini.model_validate(other),
        last_message=last_msg_out,
        unread_count=unread,
        last_message_at=conversation.last_message_at,
        created_at=conversation.created_at,
    )


async def _require_participant(
    db: AsyncSession, conversation_id: uuid.UUID, user_id: uuid.UUID
) -> Conversation:
    """Load the conversation OR 404. Authorisation: caller must be a
    participant. Returning 404 (not 403) is intentional — leaking "this
    conversation exists but you're not in it" is information disclosure.
    """
    conversation = await repository.get_by_id(db, conversation_id)
    if conversation is None or not repository.is_participant(conversation, user_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation introuvable.",
        )
    return conversation


async def get_or_create_conversation(
    db: AsyncSession, *, user_id: uuid.UUID, other_id: uuid.UUID
) -> ConversationOut:
    """Idempotent — returns the existing pair conversation, or creates one.

    400 on self-DM. 404 if the other profile doesn't exist. Mirrors the
    `follows.service.follow` posture so the client paths read symmetrically.
    """
    if user_id == other_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tu ne peux pas te messager toi-même.",
        )
    other_profile = await repository.get_profile(db, other_id)
    if other_profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profil introuvable.",
        )

    existing = await repository.find_pair(db, user_id, other_id)
    if existing is None:
        # Sort by raw UUID so participant_a / participant_b stay
        # deterministic for a given pair. The unique index accepts any order,
        # but a consistent layout makes debugging / read replicas saner.
        a, b = sorted([user_id, other_id], key=lambda u: u.bytes)
        existing = await repository.insert_conversation(db, a, b)
    return await _conversation_to_out(db, existing, user_id)


async def list_conversations(
    db: AsyncSession, *, user_id: uuid.UUID, limit: int, offset: int
) -> Page[ConversationOut]:
    """Paged conversations for the caller, sorted by `last_message_at` desc.

    Each row carries the OTHER participant (caller's POV), the last message
    preview, and the unread count for THIS conversation (messages from the
    other party that the caller hasn't yet opened).
    """
    rows, total = await repository.list_conversations_for_user(
        db, user_id=user_id, limit=limit, offset=offset
    )
    items: list[ConversationOut] = []
    for conv in rows:
        items.append(await _conversation_to_out(db, conv, user_id))
    return Page[ConversationOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )


async def list_messages(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    conversation_id: uuid.UUID,
    limit: int,
    offset: int,
) -> Page[MessageOut]:
    """Paged thread, newest first.

    Side effect: flips every unread row in THIS conversation NOT sent by the
    caller to `read_at = now()`. The cost is one cheap UPDATE per thread open
    — the partial unread index keeps it constant-time when there's nothing
    to flip (the common case after the first fetch).
    """
    conversation = await _require_participant(db, conversation_id, user_id)

    # Mark-on-read BEFORE the read so the returned page reflects the post-
    # flip state of `read_at`. Cheap when there's nothing to flip.
    await repository.mark_received_as_read(
        db, conversation_id=conversation.id, user_id=user_id
    )

    rows, total = await repository.list_messages(
        db, conversation_id=conversation.id, limit=limit, offset=offset
    )
    items = [_message_out(m, sender) for m, sender in rows]
    return Page[MessageOut](
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        has_more=offset + len(items) < total,
    )


async def create_message(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    conversation_id: uuid.UUID,
    body: str,
) -> MessageOut:
    """Insert a message into the conversation.

    404 if the caller isn't a participant. The `Conversation.last_message_at`
    bump happens inside `repository.insert_message` in the same transaction.
    """
    conversation = await _require_participant(db, conversation_id, user_id)
    message = await repository.insert_message(
        db,
        conversation_id=conversation.id,
        sender_id=user_id,
        body=body,
    )
    # Pull the sender profile so the response carries the AuthorMini.
    sender = await repository.get_profile(db, user_id)
    if sender is None:
        # Shouldn't happen — the caller is authenticated and has a profile.
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Profil expéditeur introuvable.",
        )
    return _message_out(message, sender)


async def unread_count(
    db: AsyncSession, user_id: uuid.UUID
) -> UnreadMessagesCount:
    """Total unread messages across all conversations — drives the bell dot."""
    return UnreadMessagesCount(
        count=await repository.unread_count_for_user(db, user_id)
    )
