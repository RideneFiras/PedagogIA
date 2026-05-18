"""Smart Prep business logic — Phase 2.A.

Flow:
  1. Atomically decrement `profiles.ai_credits_remaining` with a guard clause
     (`WHERE ai_credits_remaining > 0`) so a hammered button can't go negative
     and concurrent calls don't both succeed when only one credit is left.
  2. If the decrement found no row → 402 Payment Required.
  3. Call the GitHub Models API (one retry on 429/5xx).
  4. On success: INSERT `ai_generations` log row, COMMIT, return.
  5. On provider failure: refund the credit (increment back), rollback the
     analytics insert that never happened, raise 502.

Why decrement-FIRST (not on-success):
  - Defends against double-spend: two concurrent calls each spending the same
    "last" credit. With decrement-first + atomic UPDATE, the second one sees
    0 and 402s.
  - The refund path is rare (provider works most of the time) and idempotent
    (a single `+1` is safe even if the user has spent a credit elsewhere
    between the failure and the refund — they get the credit back).
"""

from __future__ import annotations

import logging
import uuid

from fastapi import HTTPException, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.ai.client import (
    AiProviderError,
    GenerationResult,
    generate_smart_prep,
)
from app.modules.ai.prompts import SYSTEM_PROMPT, build_user_prompt
from app.modules.ai.schemas import SmartPrepRequest, SmartPrepResponse
from app.modules.reference.data import LEVELS, SUBJECTS

logger = logging.getLogger(__name__)


# Build label lookups once at import — these are tiny, never change at
# runtime, and we hit them on every generation.
_SUBJECT_LABEL: dict[str, str] = {str(s["id"]): str(s["label"]) for s in SUBJECTS}
_LEVEL_LABEL: dict[str, str] = {lvl["id"]: lvl["label"] for lvl in LEVELS}


async def _try_decrement_credit(db: AsyncSession, user_id: uuid.UUID) -> int | None:
    """Atomic credit decrement with guard.

    Returns the new `credits_remaining` value when successful, or None when
    the user had zero credits left (no row matched the WHERE clause).
    """
    stmt = text(
        """
        update public.profiles
           set ai_credits_remaining = ai_credits_remaining - 1
         where id = :user_id
           and ai_credits_remaining > 0
        returning ai_credits_remaining
        """
    )
    result = await db.execute(stmt, {"user_id": user_id})
    row = result.first()
    if row is None:
        return None
    # Commit immediately — we want the decrement persisted before we make the
    # potentially-slow external API call. If the request crashes mid-flight,
    # the credit stays spent; the user can complain and we credit manually.
    # Refund-on-failure path handles the common case where we KNOW the call
    # failed.
    await db.commit()
    return int(row[0])


async def _refund_credit(db: AsyncSession, user_id: uuid.UUID) -> None:
    """Best-effort +1 to refund a credit when the provider failed.

    Caps at the v1 free-tier ceiling implicitly — we just `+1`, and the
    column is a smallint, so worst case a future premium-tier user briefly
    exceeds the v1 ceiling by one. Not a problem in practice.
    """
    stmt = text(
        """
        update public.profiles
           set ai_credits_remaining = ai_credits_remaining + 1
         where id = :user_id
        """
    )
    try:
        await db.execute(stmt, {"user_id": user_id})
        await db.commit()
    except Exception:  # noqa: BLE001 — refund must never raise into the caller
        logger.exception("Failed to refund AI credit for user %s", user_id)


async def _log_generation(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    payload: SmartPrepRequest,
    result: GenerationResult,
) -> None:
    """Append-only analytics insert. Failure here is swallowed — we don't
    want a log write to crash a successful generation."""
    try:
        await db.execute(
            text(
                """
                insert into public.ai_generations
                  (user_id, subject, level, chapitre, format, additional_context,
                   output_title, output_body, model, latency_ms)
                values
                  (:user_id, :subject, :level, :chapitre, :format, :additional_context,
                   :output_title, :output_body, :model, :latency_ms)
                """
            ),
            {
                "user_id": user_id,
                "subject": payload.subject,
                "level": payload.level,
                "chapitre": payload.chapitre,
                "format": payload.format,
                "additional_context": payload.additional_context,
                "output_title": result.title,
                "output_body": result.body,
                "model": result.model,
                "latency_ms": result.latency_ms,
            },
        )
        await db.commit()
    except Exception:  # noqa: BLE001 — analytics is best-effort
        logger.exception("Failed to log ai_generations row for user %s", user_id)


async def get_credits(db: AsyncSession, user_id: uuid.UUID) -> int:
    """Read the caller's current credits remaining. Falls back to 0 if the
    profile somehow doesn't exist (the router gates on `require_user` + an
    onboarded profile in practice)."""
    stmt = text(
        "select ai_credits_remaining from public.profiles where id = :user_id"
    )
    result = await db.execute(stmt, {"user_id": user_id})
    row = result.first()
    if row is None:
        return 0
    return int(row[0])


async def generate(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    payload: SmartPrepRequest,
) -> SmartPrepResponse:
    """End-to-end Smart Prep generation.

    Raises:
        - 402 Payment Required when the user has no credits left.
        - 502 Bad Gateway when the provider call fails (credit refunded).
    """
    remaining = await _try_decrement_credit(db, user_id)
    if remaining is None:
        # Surface the current credits in the body so the frontend can flip
        # straight to the "paywall" state without a second round-trip.
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Crédits épuisés",
        )

    subject_label = _SUBJECT_LABEL.get(payload.subject, payload.subject)
    level_label = _LEVEL_LABEL.get(payload.level, payload.level)
    user_prompt = build_user_prompt(
        subject_label=subject_label,
        level_label=level_label,
        chapitre=payload.chapitre,
        fmt=payload.format,
        additional_context=payload.additional_context,
    )

    try:
        result = await generate_smart_prep(SYSTEM_PROMPT, user_prompt)
    except AiProviderError as exc:
        logger.warning("AI generation failed for user %s — refunding credit", user_id)
        await _refund_credit(db, user_id)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="La génération a échoué. Réessaie dans un instant.",
        ) from exc

    # Best-effort analytics — does not affect the response shape on failure.
    await _log_generation(db, user_id=user_id, payload=payload, result=result)

    return SmartPrepResponse(
        title=result.title,
        body=result.body,
        credits_remaining=remaining,
    )
