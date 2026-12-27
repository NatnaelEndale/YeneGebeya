"""HTTP routes for marketplace discovery (M1, M2)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db

from . import service
from .integration import CurrentUser, EnvelopeRoute, optional_current_user
from .schemas import (
    Condition,
    ErrorResponse,
    ListingCard,
    ListingDetail,
    ListingType,
    Page,
)

ERROR_RESPONSES = {
    401: {"model": ErrorResponse, "description": "Unauthorized"},
    403: {"model": ErrorResponse, "description": "Forbidden"},
    404: {"model": ErrorResponse, "description": "Not Found"},
    409: {"model": ErrorResponse, "description": "Conflict"},
    422: {"model": ErrorResponse, "description": "Unprocessable Entity"},
}

router = APIRouter(
    tags=["marketplace"],
    route_class=EnvelopeRoute,
    responses=ERROR_RESPONSES,
)

Db = Annotated[Session, Depends(get_db)]
OptionalUser = Annotated[CurrentUser | None, Depends(optional_current_user)]


@router.get(
    "/listings",
    operation_id="browse_listings",
    response_model=Page[ListingCard],
    summary="Browse",
)
def browse_listings(
    db: Db,
    q: Annotated[
        str | None,
        Query(
            max_length=100,
            description="Case-insensitive match on title or description",
        ),
    ] = None,
    listing_type: Annotated[ListingType | None, Query(alias="type")] = None,
    category_id: Annotated[int | None, Query()] = None,
    condition: Annotated[Condition | None, Query()] = None,
    area_id: Annotated[int | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Page[ListingCard]:
    """Public. Available, not removed, owner not suspended. Newest first."""
    items, total, effective_page = service.browse_listings(
        db,
        q=q,
        listing_type=listing_type,
        category_id=category_id,
        condition=condition,
        area_id=area_id,
        page=page,
        page_size=page_size,
    )
    return Page[ListingCard](
        items=items,
        page=effective_page,
        page_size=page_size,
        total=total,
    )


@router.get(
    "/listings/{listing_id}",
    operation_id="get_listing",
    response_model=ListingDetail,
    summary="Get Listing",
)
def get_listing(
    db: Db,
    viewer: OptionalUser,
    listing_id: int,
) -> ListingDetail:
    """Public listing detail with optional viewer-specific actions."""
    viewer_id = viewer.id if viewer is not None else None
    return service.get_listing_detail(db, listing_id, viewer_id=viewer_id)


@router.get(
    "/users/{user_id}/listings",
    operation_id="list_user_listings",
    response_model=Page[ListingCard],
    summary="User Listings",
)
def list_user_listings(
    db: Db,
    user_id: int,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Page[ListingCard]:
    """That user's Available listings (public profile page)."""
    items, total, effective_page = service.list_user_listings(
        db,
        user_id,
        page=page,
        page_size=page_size,
    )
    return Page[ListingCard](
        items=items,
        page=effective_page,
        page_size=page_size,
        total=total,
    )
