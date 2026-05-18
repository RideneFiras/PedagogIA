import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.reference.data import LEVEL_IDS, REGION_IDS, SUBJECT_IDS


class ProfileBase(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    school: str | None = Field(default=None, max_length=160)
    region: str | None = Field(default=None, max_length=80)
    subjects: list[str] = Field(default_factory=list, max_length=15)
    levels: list[str] = Field(default_factory=list, max_length=15)
    bio: str | None = Field(default=None, max_length=2000)
    avatar_url: str | None = Field(default=None, max_length=500)

    @field_validator("region")
    @classmethod
    def _check_region(cls, v: str | None) -> str | None:
        if v is None:
            return None
        if v not in REGION_IDS:
            raise ValueError(f"Unknown region id: {v}")
        return v

    @field_validator("subjects")
    @classmethod
    def _check_subjects(cls, v: list[str]) -> list[str]:
        unknown = [s for s in v if s not in SUBJECT_IDS]
        if unknown:
            raise ValueError(f"Unknown subject id(s): {', '.join(unknown)}")
        # de-dupe, preserve order
        return list(dict.fromkeys(v))

    @field_validator("levels")
    @classmethod
    def _check_levels(cls, v: list[str]) -> list[str]:
        unknown = [s for s in v if s not in LEVEL_IDS]
        if unknown:
            raise ValueError(f"Unknown level id(s): {', '.join(unknown)}")
        # de-dupe, preserve order
        return list(dict.fromkeys(v))


class ProfileCreate(ProfileBase):
    """Onboarding payload — same as base; id comes from the verified JWT."""


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    school: str | None = Field(default=None, max_length=160)
    region: str | None = Field(default=None, max_length=80)
    subjects: list[str] | None = Field(default=None, max_length=15)
    levels: list[str] | None = Field(default=None, max_length=15)
    bio: str | None = Field(default=None, max_length=2000)
    avatar_url: str | None = Field(default=None, max_length=500)

    @field_validator("region")
    @classmethod
    def _check_region(cls, v: str | None) -> str | None:
        if v is not None and v not in REGION_IDS:
            raise ValueError(f"Unknown region id: {v}")
        return v

    @field_validator("subjects")
    @classmethod
    def _check_subjects(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        unknown = [s for s in v if s not in SUBJECT_IDS]
        if unknown:
            raise ValueError(f"Unknown subject id(s): {', '.join(unknown)}")
        return list(dict.fromkeys(v))

    @field_validator("levels")
    @classmethod
    def _check_levels(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        unknown = [s for s in v if s not in LEVEL_IDS]
        if unknown:
            raise ValueError(f"Unknown level id(s): {', '.join(unknown)}")
        return list(dict.fromkeys(v))


class ProfileOut(ProfileBase):
    """Full profile shape returned by GET `/profiles/{id}` and `/profiles/me`.

    Phase 1.5.E added the social-graph counts:
      - `followers_count` — people who follow this profile
      - `following_count` — people this profile follows
      - `following` — whether the *viewer* currently follows this profile
        (false for anon viewers and for the viewer's own profile)
    All three default to safe values so legacy code paths that build a
    `ProfileOut` without hydrating counts (e.g. tests, fixtures) still pass.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    followers_count: int = 0
    following_count: int = 0
    following: bool = False
    # Phase 2.A — Smart Prep free-tier credits. Always present so the frontend
    # can read it without optional chaining. Defaults to 5 for safety on any
    # legacy fixture / test row that doesn't carry it.
    ai_credits_remaining: int = 5
    # Phase 2.C — admin role flag. Visible to all viewers (the read-all
    # policy on profiles already exposes the column); the frontend reads it
    # only to conditionally render the "Administration" sidebar item.
    # SECURITY: this field is intentionally absent from `ProfileUpdate` so a
    # teacher cannot elevate themselves via PATCH /profiles/me. The backend
    # never trusts this wire value for gating either — `require_admin`
    # re-reads from the DB.
    is_admin: bool = False
    created_at: datetime
    updated_at: datetime


class ProfileSearchFilters(BaseModel):
    """Query parameters for the people-search endpoint `GET /profiles`.

    `q` is the only field that requires `min_length=1` when present — mirrors
    the `GET /posts?q=` hardening so a hostile empty string still returns
    422 rather than silently matching everything.
    """

    q: str | None = Field(default=None, min_length=1, max_length=120)
    subject: str | None = Field(default=None, max_length=80)
    level: str | None = Field(default=None, max_length=40)
    region: str | None = Field(default=None, max_length=80)
    school: str | None = Field(default=None, max_length=160)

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

    @field_validator("region")
    @classmethod
    def _check_region(cls, v: str | None) -> str | None:
        if v is not None and v not in REGION_IDS:
            raise ValueError(f"Unknown region id: {v}")
        return v
