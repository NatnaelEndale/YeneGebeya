"""HTTP routes for exchanges (E1-E4)."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db

from . import service
from .integration import CurrentUser, EnvelopeRoute, current_user, transaction
from .schemas import ErrorResponse, Page, ProposalCreate, ProposalOut

ERROR_RESPONSES = {
    401: {"model": ErrorResponse, "description": "Unauthorized"},
    403: {"model": ErrorResponse, "description": "Forbidden"},
    404: {"model": ErrorResponse, "description": "Not Found"},
    409: {"model": ErrorResponse, "description": "Conflict"},
    422: {"model": ErrorResponse, "description": "Unprocessable Entity"},
}

router = APIRouter(
    prefix="/exchanges",
    tags=["exchanges"],
    route_class=EnvelopeRoute,
    responses=ERROR_RESPONSES,
)

Db = Annotated[Session, Depends(get_db)]
User = Annotated[CurrentUser, Depends(current_user)]


@router.get(
    "",
    operation_id="list_proposals",
    response_model=Page[ProposalOut],
    summary="List",
)
def list_proposals(
    db: Db,
    user: User,
    box: Annotated[Literal["sent", "received"], Query()],
    listing_id: Annotated[int | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Page[ProposalOut]:
    items, total = service.list_proposals(
        db,
        user.id,
        box=box,
        listing_id=listing_id,
        page=page,
        page_size=page_size,
    )
    return Page[ProposalOut](items=items, page=page, page_size=page_size, total=total)


@router.post(
    "",
    operation_id="create_proposal",
    status_code=status.HTTP_201_CREATED,
    response_model=ProposalOut,
    summary="Propose",
)
def create_proposal(db: Db, user: User, payload: ProposalCreate) -> ProposalOut:
    with transaction(db):
        return service.create_proposal(db, user.id, payload)


@router.get(
    "/{proposal_id}",
    operation_id="get_proposal",
    response_model=ProposalOut,
    summary="Get Proposal",
)
def get_proposal(db: Db, user: User, proposal_id: int) -> ProposalOut:
    return service.get_proposal(db, user.id, proposal_id)


@router.post(
    "/{proposal_id}/accept",
    operation_id="accept_proposal",
    response_model=ProposalOut,
    summary="Accept",
)
def accept_proposal(db: Db, user: User, proposal_id: int) -> ProposalOut:
    with transaction(db):
        return service.accept_proposal(db, user.id, proposal_id)


@router.post(
    "/{proposal_id}/reject",
    operation_id="reject_proposal",
    response_model=ProposalOut,
    summary="Reject",
)
def reject_proposal(db: Db, user: User, proposal_id: int) -> ProposalOut:
    with transaction(db):
        return service.reject_proposal(db, user.id, proposal_id)


@router.post(
    "/{proposal_id}/withdraw",
    operation_id="withdraw_proposal",
    response_model=ProposalOut,
    summary="Withdraw",
)
def withdraw_proposal(db: Db, user: User, proposal_id: int) -> ProposalOut:
    with transaction(db):
        return service.withdraw_proposal(db, user.id, proposal_id)


@router.post(
    "/{proposal_id}/confirm",
    operation_id="confirm_exchange",
    response_model=ProposalOut,
    summary="Confirm Handover",
)
def confirm_exchange(db: Db, user: User, proposal_id: int) -> ProposalOut:
    with transaction(db):
        return service.confirm_exchange(db, user.id, proposal_id)


@router.post(
    "/{proposal_id}/cancel",
    operation_id="cancel_exchange",
    response_model=ProposalOut,
    summary="Cancel",
)
def cancel_exchange(db: Db, user: User, proposal_id: int) -> ProposalOut:
    with transaction(db):
        return service.cancel_exchange(db, user.id, proposal_id)
