"""ORM models for ``exchange_proposals`` and ``exchange_offer_items``."""

from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    FetchedValue,
    String,
    Text,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class ExchangesBase(DeclarativeBase):
    pass


class ExchangeProposal(ExchangesBase):
    __tablename__ = "exchange_proposals"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    target_listing_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    proposer_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    message: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="pending")
    proposer_confirmed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="false"
    )
    owner_confirmed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default="false"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        server_onupdate=FetchedValue(),
    )


class ExchangeOfferItem(ExchangesBase):
    __tablename__ = "exchange_offer_items"

    proposal_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    listing_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
