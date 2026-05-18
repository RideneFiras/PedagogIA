"""Data access for direct messages.

Indexed queries:
  - `conversations_pkey (id)`                              — get_by_id / participation check
  - `conversations_pair_uq (least, greatest)`              — pair lookup in get_or_create
  - `messages_conversation_idx (conversation_id, created_at desc)` — list_messages
  - `messages_unread_idx (conversation_id, sender_id) WHERE read_at IS NULL`
        — unread_count_for_user + mark_received_as_read
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy import and_, exists, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.messages.models import Conversation, Message
from app.modules.profiles.models import Profile


def _utcnow() -> datetime:
    return datetime.now(tz=timezone.utc)


async def get_by_id(
    db: AsyncSession, conversation_id: uuid.UUID
) -> Conversation | None:
    stmt = select(Conversation).where(Conversation.id == conversation_id).limit(1)
    return (await db.execute(stmt)).scalar_one_or_none()


def is_participant(conversation: Conversation, user_id: uuid.UUID) -> bool:
    return conversation.participant_a == user_id or conversation.participant_b == user_id


async def find_pair(
    db: AsyncSession, user_a: uuid.UUID, user_b: uuid.UUID
) -> Conversation | None:
    """Look up the (unordered) pair conversation between `user_a` and `user_b`.

    Two-way OR rather than `least/greatest` in SQL — both routes hit the same
    pair-unique index implicitly, and OR keeps the SQL portable / readable.
    """
    stmt = (
        select(Conversation)
        .where(
            or_(
                and_(
                    Conversation.participant_a == user_a,
                    Conversation.participant_b == user_b,
                ),
                and_(
                    Conversation.participant_a == user_b,
                    Conversation.participant_b == user_a,
                ),
            )
        )
        .limit(1)
    )
    return (await db.execute(stmt)).scalar_one_or_none()


async def insert_conversation(
    db: AsyncSession, user_a: uuid.UUID, user_b: uuid.UUID
) -> Conversation:
    """Insert a new conversation row. Caller is responsible for the prior
    pair-lookup; we still catch the `IntegrityError` from the pair-unique
    index to cover the (rare) concurrent-insert race.
    """
    row = Conversation(participant_a=user_a, participant_b=user_b)
    db.add(row)
    try:
        await db.commit()
    except IntegrityError:
        # Race: the other side inserted the same pair between our find_pair
        # and our commit. Roll back and let the service re-fetch.
        await db.rollback()
        existing = await find_pair(db, user_a, user_b)
        if existing is None:
            # Shouldn't happen — re-raise so the surface is a clean 500 not a
            # silent-None.
            raise
        return existing
    await db.refresh(row)
    return row


async def insert_message(
    db: AsyncSession,
    *,
    conversation_id: uuid.UUID,
    sender_id: uuid.UUID,
    body: str,
) -> Message:
    row = Message(conversation_id=conversation_id, sender_id=sender_id, body=body)
    db.add(row)
    # Bump conversation.last_message_at in the same transaction so the list
    # sort stays correct without a follow-up write.
    await db.execute(
        update(Conversation)
        .where(Conversation.id == conversation_id)
        .values(last_message_at=_utcnow())
    )
    await db.commit()
    await db.refresh(row)
    return row


async def list_messages(
    db: AsyncSession,
    *,
    conversation_id: uuid.UUID,
    limit: int,
    offset: int,
) -> tuple[list[tuple[Message, Profile]], int]:
    """Paged messages for a conversation, newest first.

    Returns `(rows, total)` where each row is `(message, sender_profile)`.
    The frontend reverses the page so the newest message lands at the bottom
    (Messenger idiom).
    """
    base = (
        select(Message, Profile)
        .join(Profile, Profile.id == Message.sender_id)
        .where(Message.conversation_id == conversation_id)
    )
    count_stmt = (
        select(func.count())
        .select_from(Message)
        .where(Message.conversation_id == conversation_id)
    )
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = base.order_by(Message.created_at.desc()).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).all()
    return [(m, p) for m, p in rows], int(total)


async def latest_message(
    db: AsyncSession, conversation_id: uuid.UUID
) -> tuple[Message, Profile] | None:
    """Most recent message in the conversation, hydrated with its sender.

    Used by `list_conversations` to preview the latest message inline.
    """
    stmt = (
        select(Message, Profile)
        .join(Profile, Profile.id == Message.sender_id)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.desc())
        .limit(1)
    )
    row = (await db.execute(stmt)).first()
    if row is None:
        return None
    m, p = row
    return m, p


async def unread_count_in_conversation(
    db: AsyncSession, *, conversation_id: uuid.UUID, user_id: uuid.UUID
) -> int:
    """Unread messages in this conversation NOT sent by `user_id`.

    Partial-index-backed (`messages_unread_idx`). Hot per the per-row count on
    the conversations list.
    """
    stmt = (
        select(func.count())
        .select_from(Message)
        .where(
            and_(
                Message.conversation_id == conversation_id,
                Message.sender_id != user_id,
                Message.read_at.is_(None),
            )
        )
    )
    return int((await db.execute(stmt)).scalar_one())


async def unread_count_for_user(db: AsyncSession, user_id: uuid.UUID) -> int:
    """Total unread messages across all conversations for `user_id`.

    Joined against `conversations` to make sure orphaned-by-RLS rows don't
    leak in — paranoia, since the FK cascade already covers it.
    """
    stmt = (
        select(func.count())
        .select_from(Message)
        .where(
            and_(
                Message.sender_id != user_id,
                Message.read_at.is_(None),
                exists().where(
                    and_(
                        Conversation.id == Message.conversation_id,
                        or_(
                            Conversation.participant_a == user_id,
                            Conversation.participant_b == user_id,
                        ),
                    )
                ),
            )
        )
    )
    return int((await db.execute(stmt)).scalar_one())


async def mark_received_as_read(
    db: AsyncSession, *, conversation_id: uuid.UUID, user_id: uuid.UUID
) -> int:
    """Flip every unread message in this conversation NOT sent by `user_id`
    to `read_at = now()`. Returns the count of rows updated.
    """
    stmt = (
        update(Message)
        .where(
            and_(
                Message.conversation_id == conversation_id,
                Message.sender_id != user_id,
                Message.read_at.is_(None),
            )
        )
        .values(read_at=_utcnow())
    )
    result = await db.execute(stmt)
    await db.commit()
    return int(result.rowcount or 0)


async def list_conversations_for_user(
    db: AsyncSession, *, user_id: uuid.UUID, limit: int, offset: int
) -> tuple[list[Conversation], int]:
    """Paged conversations where `user_id` is a participant, newest first.

    Sort key is `last_message_at desc` (denormalized on the row). Total is
    used for pagination — same shape as the rest of the API.
    """
    base = select(Conversation).where(
        or_(
            Conversation.participant_a == user_id,
            Conversation.participant_b == user_id,
        )
    )
    count_stmt = select(func.count()).select_from(base.order_by(None).subquery())
    total = (await db.execute(count_stmt)).scalar_one()
    stmt = (
        base.order_by(Conversation.last_message_at.desc())
        .limit(limit)
        .offset(offset)
    )
    rows = (await db.execute(stmt)).scalars().all()
    return list(rows), int(total)


async def get_profile(
    db: AsyncSession, profile_id: uuid.UUID
) -> Profile | None:
    """Load a single profile row by id — used to hydrate `other_participant`.

    Kept here (rather than in profiles.repository) to avoid the circular
    import that bites notifications/follows. Two-line lookup; not worth the
    refactor.
    """
    stmt = select(Profile).where(Profile.id == profile_id).limit(1)
    return (await db.execute(stmt)).scalar_one_or_none()
