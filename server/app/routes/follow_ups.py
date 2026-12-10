"""Follow-up Reminder API route handlers."""

from fastapi import APIRouter, Depends, Query, status
from pymongo.asynchronous.database import AsyncDatabase

from app.core.database import get_db
from app.schemas.follow_up import (
    FollowUpCreate,
    FollowUpResponse,
    FollowUpStatus,
    FollowUpUpdate,
)
from app.services import follow_up_service

from app.core.security import get_current_user

router = APIRouter(
    prefix="/api",
    tags=["Follow-ups"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "/follow-ups",
    response_model=FollowUpResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a follow-up reminder",
)
async def create_follow_up_endpoint(
    payload: FollowUpCreate,
    db: AsyncDatabase = Depends(get_db),
) -> FollowUpResponse:
    """Create a follow-up reminder linked to an existing buyer and optional visit."""
    return await follow_up_service.create_follow_up(db, payload)


@router.get(
    "/follow-ups",
    response_model=list[FollowUpResponse],
    summary="List follow-up reminders",
)
async def list_follow_ups_endpoint(
    buyer_id: str | None = Query(default=None, description="Filter by buyer ID"),
    visit_id: str | None = Query(default=None, description="Filter by visit ID"),
    follow_up_status: FollowUpStatus | None = Query(
        default=None, alias="status", description="Filter by follow-up status"
    ),
    db: AsyncDatabase = Depends(get_db),
) -> list[FollowUpResponse]:
    """List follow-up reminders with optional buyer_id, visit_id, and status filters."""
    return await follow_up_service.list_follow_ups(
        db,
        buyer_id=buyer_id,
        visit_id=visit_id,
        follow_up_status=follow_up_status,
    )


@router.get(
    "/follow-ups/{follow_up_id}",
    response_model=FollowUpResponse,
    summary="Get a follow-up reminder by ID",
)
async def get_follow_up_endpoint(
    follow_up_id: str,
    db: AsyncDatabase = Depends(get_db),
) -> FollowUpResponse:
    """Retrieve a single follow-up reminder by MongoDB ObjectId."""
    return await follow_up_service.get_follow_up_by_id(db, follow_up_id)


@router.get(
    "/buyers/{buyer_id}/follow-ups",
    response_model=list[FollowUpResponse],
    summary="List follow-up reminders for a buyer",
)
async def list_buyer_follow_ups_endpoint(
    buyer_id: str,
    db: AsyncDatabase = Depends(get_db),
) -> list[FollowUpResponse]:
    """Retrieve all follow-up reminders for an existing buyer."""
    return await follow_up_service.list_follow_ups_for_buyer(db, buyer_id)


@router.patch(
    "/follow-ups/{follow_up_id}",
    response_model=FollowUpResponse,
    summary="Update a follow-up reminder",
)
async def update_follow_up_endpoint(
    follow_up_id: str,
    payload: FollowUpUpdate,
    db: AsyncDatabase = Depends(get_db),
) -> FollowUpResponse:
    """Update a follow-up reminder's status, due date, or details."""
    return await follow_up_service.update_follow_up(db, follow_up_id, payload)

