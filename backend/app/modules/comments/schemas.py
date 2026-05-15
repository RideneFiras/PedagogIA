import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.posts.schemas import AuthorMini


class CommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class CommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    post_id: uuid.UUID
    author: AuthorMini
    body: str
    created_at: datetime
