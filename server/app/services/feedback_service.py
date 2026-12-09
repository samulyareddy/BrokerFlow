"""Service layer for Property Visit Feedback persistence in MongoDB."""

from bson import ObjectId
from fastapi import HTTPException, status
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.models.collections import (
    PROPERTY_VISITS_COLLECTION,
    VISIT_FEEDBACK_COLLECTION,
    to_object_id,
    utc_now,
)
from app.schemas.visit_feedback import VisitFeedback, VisitFeedbackResponse


def _parse_visit_object_id(visit_id: str) -> ObjectId:
    """Validate and convert visit_id to ObjectId, raising HTTP 400 on failure."""
    try:
        return to_object_id(visit_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid visit ID format.",
        ) from exc


async def _get_visit_or_404(db: AsyncDatabase, visit_oid: ObjectId) -> dict:
    """Fetch the visit document or raise HTTP 404."""
    visit = await db[PROPERTY_VISITS_COLLECTION].find_one({"_id": visit_oid})
    if visit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Property visit not found.",
        )
    return visit


async def submit_visit_feedback(
    db: AsyncDatabase, visit_id: str, payload: VisitFeedback
) -> VisitFeedbackResponse:
    """Create or update the single feedback record for a property visit."""
    visit_oid = _parse_visit_object_id(visit_id)
    visit = await _get_visit_or_404(db, visit_oid)
    buyer_oid = to_object_id(visit["buyer_id"])

    now = utc_now()
    feedback_fields = payload.model_dump(mode="python")

    saved_doc = await db[VISIT_FEEDBACK_COLLECTION].find_one_and_update(
        {"visit_id": visit_oid},
        {
            "$set": {
                **feedback_fields,
                "visit_id": visit_oid,
                "buyer_id": buyer_oid,
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )

    await db[PROPERTY_VISITS_COLLECTION].update_one(
        {"_id": visit_oid},
        {"$set": {"feedback": feedback_fields, "updated_at": now}},
    )

    return VisitFeedbackResponse.model_validate(saved_doc)


async def get_visit_feedback(
    db: AsyncDatabase, visit_id: str
) -> VisitFeedbackResponse:
    """Retrieve the feedback record for a property visit."""
    visit_oid = _parse_visit_object_id(visit_id)
    await _get_visit_or_404(db, visit_oid)

    doc = await db[VISIT_FEEDBACK_COLLECTION].find_one({"visit_id": visit_oid})
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback not found for this visit.",
        )
    return VisitFeedbackResponse.model_validate(doc)

