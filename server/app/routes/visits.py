"""Property Visit Scheduling API route handlers."""

from fastapi import APIRouter, Depends, Query, status
from pymongo.asynchronous.database import AsyncDatabase

from app.core.database import get_db
from app.schemas.property_visit import (
    PropertyVisitCreate,
    PropertyVisitResponse,
    PropertyVisitUpdate,
    VisitStatus,
)
from app.schemas.visit_feedback import VisitFeedback, VisitFeedbackResponse
from app.services import feedback_service, visit_service

from app.core.security import get_current_user

router = APIRouter(
    prefix="/api",
    tags=["Property Visits"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "/visits",
    response_model=PropertyVisitResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Schedule a property visit",
)
async def create_visit_endpoint(
    payload: PropertyVisitCreate,
    db: AsyncDatabase = Depends(get_db),
) -> PropertyVisitResponse:
    """Create a new property visit linked to an existing buyer."""
    return await visit_service.create_visit(db, payload)


@router.get(
    "/visits",
    response_model=list[PropertyVisitResponse],
    summary="List all property visits",
)
async def list_visits_endpoint(
    buyer_id: str | None = Query(default=None, description="Filter by buyer ID"),
    visit_status: VisitStatus | None = Query(
        default=None, alias="status", description="Filter by visit status"
    ),
    db: AsyncDatabase = Depends(get_db),
) -> list[PropertyVisitResponse]:
    """List property visits with optional buyer_id and status filters."""
    return await visit_service.list_visits(
        db, buyer_id=buyer_id, visit_status=visit_status
    )


@router.get(
    "/visits/{visit_id}",
    response_model=PropertyVisitResponse,
    summary="Get a property visit by ID",
)
async def get_visit_endpoint(
    visit_id: str,
    db: AsyncDatabase = Depends(get_db),
) -> PropertyVisitResponse:
    """Retrieve a single property visit by MongoDB ObjectId."""
    return await visit_service.get_visit_by_id(db, visit_id)


@router.get(
    "/buyers/{buyer_id}/visits",
    response_model=list[PropertyVisitResponse],
    summary="List property visits for a specific buyer",
)
async def list_buyer_visits_endpoint(
    buyer_id: str,
    db: AsyncDatabase = Depends(get_db),
) -> list[PropertyVisitResponse]:
    """Retrieve all property visits scheduled for an existing buyer."""
    return await visit_service.list_visits_for_buyer(db, buyer_id)


@router.patch(
    "/visits/{visit_id}",
    response_model=PropertyVisitResponse,
    summary="Update a property visit",
)
async def update_visit_endpoint(
    visit_id: str,
    payload: PropertyVisitUpdate,
    db: AsyncDatabase = Depends(get_db),
) -> PropertyVisitResponse:
    """Update a property visit's status, date/time, address, or feedback."""
    return await visit_service.update_visit(db, visit_id, payload)


@router.post(
    "/visits/{visit_id}/feedback",
    response_model=VisitFeedbackResponse,
    status_code=status.HTTP_200_OK,
    summary="Submit or update feedback for a property visit",
)
async def submit_visit_feedback_endpoint(
    visit_id: str,
    payload: VisitFeedback,
    db: AsyncDatabase = Depends(get_db),
) -> VisitFeedbackResponse:
    """Submit or update the single structured feedback record for a visit."""
    return await feedback_service.submit_visit_feedback(db, visit_id, payload)


@router.get(
    "/visits/{visit_id}/feedback",
    response_model=VisitFeedbackResponse,
    summary="Get feedback for a property visit",
)
async def get_visit_feedback_endpoint(
    visit_id: str,
    db: AsyncDatabase = Depends(get_db),
) -> VisitFeedbackResponse:
    """Retrieve the structured feedback record for a property visit."""
    return await feedback_service.get_visit_feedback(db, visit_id)

