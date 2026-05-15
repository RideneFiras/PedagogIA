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
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    updated_at: datetime
