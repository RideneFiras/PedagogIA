from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.posts.schemas import AuthorMini

# Source-of-truth list for reaction kinds at the API edge. Mirrors the
# Postgres enum `public.reaction_kind` and the frontend `REACTION_KINDS`
# constant in `frontend/features/posts/reactions.ts`. Keep them in sync.
ReactionKind = Literal[
    "like", "heart", "bravo", "inspiring", "same", "applause"
]


class LikePayload(BaseModel):
    """Request body for `POST /posts/{post_id}/like`.

    The body is fully optional — an empty POST (legacy clients) still works
    because `kind` defaults to `'like'`, matching the pre-1.5.C wire contract.
    """

    kind: ReactionKind = "like"


class LikeResponse(BaseModel):
    """Response shape for the toggle endpoint.

    `liked` + `likes_count` stay backward-compatible with pre-1.5.C clients.
    `kind` + `reactions_summary` are new — old frontends ignore them.
    """

    # Legacy fields — still surfaced for the existing frontend toggle UI.
    liked: bool
    likes_count: int
    # The caller's current reaction kind on this post, or `None` if they have
    # no reaction (i.e. they just un-reacted).
    kind: ReactionKind | None = None
    # Per-kind counts, e.g. `{"like": 12, "heart": 3, "bravo": 1}`. Missing
    # kinds are absent (rather than zero) so the wire payload stays compact.
    reactions_summary: dict[str, int] = Field(default_factory=dict)


class ReactorOut(BaseModel):
    """One row in the "who reacted" modal — Phase 1.5.D.

    `author` is the reactor's public `AuthorMini` (id / full_name / school /
    avatar_url); `kind` is the reactor's chosen reaction; `created_at` is
    when they reacted (used by the frontend to surface "il y a 2 h" hints
    even though the v1 modal only orders by it).
    """

    model_config = ConfigDict(from_attributes=True)

    author: AuthorMini
    kind: ReactionKind
    created_at: datetime
