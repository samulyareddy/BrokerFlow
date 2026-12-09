"""Service layer for Follow-up Reminder CRUD operations in MongoDB."""

from typing import Any

from bson import ObjectId
from fastapi import HTTPException, status
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.models.collections import (
    BUYERS_COLLECTION,
    FOLLOW_UPS_COLLECTION,
    PROPERTY_VISITS_COLLECTION,
    prepare_insert_document,
    prepare_update_document,
    to_object_id,
)
from app.schemas.follow_up import (
    FollowUpCreate,
    FollowUpResponse,
    FollowUpStatus,
    FollowUpUpdate,
)


def _parse_object_id(raw_id: str, label: str) -> ObjectId:
    """Validate and convert an ID string to ObjectId, raising HTTP 400 on failure."""
    try:
        return to_object_id(raw_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {label} ID format.",
        ) from exc


async def _ensure_buyer_exists(db: AsyncDatabase, buyer_oid: ObjectId) -> None:
    """Verify the referenced buyer exists in MongoDB, or raise HTTP 404."""
    buyer = await db[BUYERS_COLLECTION].find_one({"_id": buyer_oid}, {"_id": 1})
    if buyer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyer not found.",
        )


async def _ensure_visit_exists(
    db: AsyncDatabase, visit_oid: ObjectId, buyer_oid: ObjectId | None = None
) -> None:
    """Verify the referenced visit exists and optionally matches buyer_id."""
    visit = await db[PROPERTY_VISITS_COLLECTION].find_one(
        {"_id": visit_oid}, {"_id": 1, "buyer_id": 1}
    )
    if visit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Property visit not found.",
        )
    if buyer_oid is not None and to_object_id(visit["buyer_id"]) != buyer_oid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Property visit does not belong to the specified buyer.",
        )


async def create_follow_up(
    db: AsyncDatabase, payload: FollowUpCreate
) -> FollowUpResponse:
    """Create a follow-up reminder linked to an existing buyer and optional visit."""
    buyer_oid = _parse_object_id(payload.buyer_id, "buyer")
    await _ensure_buyer_exists(db, buyer_oid)

    doc_data = payload.model_dump(mode="python")
    doc_data["buyer_id"] = buyer_oid

    if payload.visit_id is not None:
        visit_oid = _parse_object_id(payload.visit_id, "visit")
        await _ensure_visit_exists(db, visit_oid, buyer_oid=buyer_oid)
        doc_data["visit_id"] = visit_oid

    doc = prepare_insert_document(doc_data)
    result = await db[FOLLOW_UPS_COLLECTION].insert_one(doc)
    created_doc = {"_id": result.inserted_id, **doc}
    return FollowUpResponse.model_validate(created_doc)


async def list_follow_ups(
    db: AsyncDatabase,
    *,
    buyer_id: str | None = None,
    visit_id: str | None = None,
    follow_up_status: FollowUpStatus | None = None,
) -> list[FollowUpResponse]:
    """List follow-up reminders with optional buyer_id, visit_id, and status filters."""
    query: dict[str, Any] = {}

    if buyer_id is not None:
        query["buyer_id"] = _parse_object_id(buyer_id, "buyer")

    if visit_id is not None:
        query["visit_id"] = _parse_object_id(visit_id, "visit")

    if follow_up_status is not None:
        query["status"] = follow_up_status.value

    cursor = db[FOLLOW_UPS_COLLECTION].find(query).sort("due_date", 1)
    documents = await cursor.to_list(length=None)
    return [FollowUpResponse.model_validate(doc) for doc in documents]


async def get_follow_up_by_id(
    db: AsyncDatabase, follow_up_id: str
) -> FollowUpResponse:
    """Fetch a single follow-up reminder by ObjectId, or raise HTTP 404."""
    follow_up_oid = _parse_object_id(follow_up_id, "follow-up")
    doc = await db[FOLLOW_UPS_COLLECTION].find_one({"_id": follow_up_oid})
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Follow-up reminder not found.",
        )
    return FollowUpResponse.model_validate(doc)


async def list_follow_ups_for_buyer(
    db: AsyncDatabase, buyer_id: str
) -> list[FollowUpResponse]:
    """Fetch all follow-up reminders for an existing buyer."""
    buyer_oid = _parse_object_id(buyer_id, "buyer")
    await _ensure_buyer_exists(db, buyer_oid)

    cursor = (
        db[FOLLOW_UPS_COLLECTION]
        .find({"buyer_id": buyer_oid})
        .sort("due_date", 1)
    )
    documents = await cursor.to_list(length=None)
    return [FollowUpResponse.model_validate(doc) for doc in documents]


async def update_follow_up(
    db: AsyncDatabase, follow_up_id: str, payload: FollowUpUpdate
) -> FollowUpResponse:
    """Update a follow-up reminder's status, due date, purpose, or references."""
    follow_up_oid = _parse_object_id(follow_up_id, "follow-up")
    raw_updates = payload.model_dump(mode="python", exclude_unset=True)

    buyer_oid: ObjectId | None = None
    if "buyer_id" in raw_updates and raw_updates["buyer_id"] is not None:
        buyer_oid = _parse_object_id(raw_updates["buyer_id"], "buyer")
        await _ensure_buyer_exists(db, buyer_oid)
        raw_updates["buyer_id"] = buyer_oid

    if "visit_id" in raw_updates and raw_updates["visit_id"] is not None:
        visit_oid = _parse_object_id(raw_updates["visit_id"], "visit")
        await _ensure_visit_exists(db, visit_oid, buyer_oid=buyer_oid)
        raw_updates["visit_id"] = visit_oid

    update_fields = prepare_update_document(raw_updates)
    updated_doc = await db[FOLLOW_UPS_COLLECTION].find_one_and_update(
        {"_id": follow_up_oid},
        {"$set": update_fields},
        return_document=ReturnDocument.AFTER,
    )
    if updated_doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Follow-up reminder not found.",
        )
    return FollowUpResponse.model_validate(updated_doc)

