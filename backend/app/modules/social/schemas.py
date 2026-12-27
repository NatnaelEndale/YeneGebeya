"""Request/response schemas for the community module (mirrors docs/openapi.json)."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.messaging.schemas import ErrorResponse, OwnerCard, Page

__all__ = [
    "CommentIn",
    "CommentOut",
    "ErrorResponse",
    "OwnerCard",
    "Page",
    "PostOut",
]


class CommentIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    body: str = Field(min_length=1, max_length=500)


class CommentOut(BaseModel):
    id: int
    author: OwnerCard
    body: str
    created_at: datetime


class PostOut(BaseModel):
    id: int
    author: OwnerCard
    body: str
    image_url: str | None
    comment_count: int
    created_at: datetime
