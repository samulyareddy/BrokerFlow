"""Buyer CRUD API route handlers."""

from fastapi import APIRouter, Depends, Query, status
from pymongo.asynchronous.database import AsyncDatabase

from app.core.database import get_db
from app.schemas.buyer import (
    BuyerCreate,
    BuyerResponse,
    BuyerStageUpdate,
    BuyerStatus,
    BuyerUpdate,
)
from app.schemas.timeline import TimelineEvent
from app.services import buyer_service, timeline_service

from app.core.security import get_current_user

router = APIRouter(
    prefix="/api/buyers",
    tags=["Buyers"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "",
    response_model=BuyerResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new buyer",
)
async def create_buyer_endpoint(
    payload: BuyerCreate,
    db: AsyncDatabase = Depends(get_db),
) -> BuyerResponse:
    """Create a new buyer record."""
    return await buyer_service.create_buyer(db, payload)


@router.get(
    "",
    response_model=list[BuyerResponse],
    summary="List buyers with optional search and filters",
)
async def list_buyers_endpoint(
    search: str | None = Query(default=None, description="Search by buyer name"),
    name: str | None = Query(default=None, description="Filter by buyer name"),
    location: str | None = Query(
        default=None, description="Filter by preferred location"
    ),
    stage: BuyerStatus | None = Query(
        default=None, description="Filter by pipeline stage"
    ),
    status_filter: BuyerStatus | None = Query(
        default=None, alias="status", description="Filter by buyer status"
    ),
    db: AsyncDatabase = Depends(get_db),
) -> list[BuyerResponse]:
    """List buyers, supporting search by name and filtering by location and stage."""
    effective_search = search or name
    effective_stage = stage or status_filter
    return await buyer_service.list_buyers(
        db,
        search=effective_search,
        location=location,
        stage=effective_stage,
    )


@router.get(
    "/{buyer_id}",
    response_model=BuyerResponse,
    summary="Get a buyer by ID",
)
async def get_buyer_endpoint(
    buyer_id: str,
    db: AsyncDatabase = Depends(get_db),
) -> BuyerResponse:
    """Retrieve a single buyer by MongoDB ObjectId."""
    return await buyer_service.get_buyer_by_id(db, buyer_id)


@router.put(
    "/{buyer_id}",
    response_model=BuyerResponse,
    summary="Update a buyer by ID",
)
async def update_buyer_endpoint(
    buyer_id: str,
    payload: BuyerUpdate,
    db: AsyncDatabase = Depends(get_db),
) -> BuyerResponse:
    """Update an existing buyer by MongoDB ObjectId."""
    return await buyer_service.update_buyer(db, buyer_id, payload)


@router.patch(
    "/{buyer_id}/stage",
    response_model=BuyerResponse,
    summary="Update a buyer's pipeline stage",
)
async def update_buyer_stage_endpoint(
    buyer_id: str,
    payload: BuyerStageUpdate,
    db: AsyncDatabase = Depends(get_db),
) -> BuyerResponse:
    """Move a buyer to a new sales pipeline stage."""
    return await buyer_service.update_buyer_stage(db, buyer_id, payload.status)


@router.delete(
    "/{buyer_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete a buyer by ID",
)
async def delete_buyer_endpoint(
    buyer_id: str,
    db: AsyncDatabase = Depends(get_db),
) -> dict[str, str]:
    """Delete a buyer by MongoDB ObjectId."""
    return await buyer_service.delete_buyer(db, buyer_id)


@router.get(
    "/{buyer_id}/timeline",
    response_model=list[TimelineEvent],
    summary="Get chronological activity timeline for a buyer",
)
async def get_buyer_timeline_endpoint(
    buyer_id: str,
    db: AsyncDatabase = Depends(get_db),
) -> list[TimelineEvent]:
    """Return verified chronological CRM activities for a buyer."""
    return await timeline_service.get_buyer_timeline(db, buyer_id)

