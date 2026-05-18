import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.modules.posts.schemas import AuthorMini


class FollowToggleResponse(BaseModel):
    """Response shape for POST/DELETE `/profiles/{id}/follow`.

    Mirrors the like-toggle convention: report the post-toggle state plus the
    fresh counts so the frontend can reconcile its optimistic flip in one
    round trip. All three counts refer to the *target* profile (the one being
    followed / unfollowed), NOT the caller.
    """

    following: bool
    followers_count: int
    following_count: int


class FollowerOut(BaseModel):
    """One row in the followers / following list (Phase 1.5.E).

    `author` is the relevant counter-party:
      - For `/followers`: the person who follows the target profile.
      - For `/following`: the person the target profile follows.
    Same shape for both list endpoints — the frontend renders the same card.
    """

    model_config = ConfigDict(from_attributes=True)

    author: AuthorMini
    created_at: datetime
