"""Pydantic schemas for Smart Prep — Phase 2.A.

Strict validation:
  - `subject` / `level` are reference ids (whitelisted against `reference.data`).
  - `chapitre` is free-text 5..200 chars (a teacher's "Le théorème de Pythagore"
    or "Les fractions").
  - `format` is one of three literals — Fiche / Quiz / Exercices — matching the
    frontend chip-radio.
  - `additional_context` is optional and capped at 500 chars so a paste-bomb
    doesn't blow the prompt budget.
"""

from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.modules.reference.data import LEVEL_IDS, SUBJECT_IDS

SmartPrepFormat = Literal["fiche", "quiz", "exercices"]


class SmartPrepRequest(BaseModel):
    """Input payload for `POST /ai/smart-prep`."""

    subject: str = Field(min_length=1, max_length=80)
    level: str = Field(min_length=1, max_length=40)
    chapitre: str = Field(min_length=5, max_length=200)
    format: SmartPrepFormat
    additional_context: str | None = Field(default=None, max_length=500)

    @field_validator("subject")
    @classmethod
    def _check_subject(cls, v: str) -> str:
        if v not in SUBJECT_IDS:
            raise ValueError(f"Unknown subject id: {v}")
        return v

    @field_validator("level")
    @classmethod
    def _check_level(cls, v: str) -> str:
        if v not in LEVEL_IDS:
            raise ValueError(f"Unknown level id: {v}")
        return v

    @field_validator("additional_context")
    @classmethod
    def _strip_blank_context(cls, v: str | None) -> str | None:
        # Treat an empty string the same as missing — saves the prompt template
        # from emitting a dangling "Contexte supplémentaire :" line.
        if v is None:
            return None
        v = v.strip()
        return v or None


class SmartPrepResponse(BaseModel):
    """Output payload for `POST /ai/smart-prep`."""

    title: str
    body: str
    credits_remaining: int


class AiCreditInfo(BaseModel):
    """Output payload for `GET /ai/credits`."""

    credits_remaining: int
