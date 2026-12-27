"""Pydantic schemas for exchanges (mirrors docs/openapi.json)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.messaging.schemas import ErrorResponse, ListingCard, OwnerCard, Page

__all__ = [
    "ErrorResponse",
    "ListingCard",
    "OwnerCard",
    "Page",
    "ProposalCreate",
    "ProposalOut",
    "ProposalStatus",
]

ProposalStatus = Literal[
    "pending",
    "accepted",
    "rejected",
    "withdrawn",
    "closed",
    "completed",
    "cancelled",
]


class ProposalCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    target_listing_id: int
    offered_listing_ids: list[int] = Field(min_length=1, max_length=5)
    message: str | None = Field(default=None, max_length=500)


class ProposalOut(BaseModel):
    id: int
    status: ProposalStatus
    message: str | None
    target_listing: ListingCard
    offered_listings: list[ListingCard]
    proposer: OwnerCard
    owner: OwnerCard
    my_role: Literal["proposer", "owner"]
    proposer_confirmed: bool
    owner_confirmed: bool
    created_at: datetime
    updated_at: datetime
