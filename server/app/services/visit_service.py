"""Service layer for Property Visit scheduling and management in MongoDB."""

from typing import Any

from bson import ObjectId
from fastapi import HTTPException, status
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.models.collections import (
    BUYERS_COLLECTION,
    PROPERTY_VISITS_COLLECTION,
    prepare_insert_document,
    prepare_update_document,
    to_object_id,
)
from app.schemas.property_visit import (
    PropertyVisitCreate,
    PropertyVisitResponse,
    PropertyVisitUpdate,
    VisitStatus,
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


async def create_visit(
    db: AsyncDatabase, payload: PropertyVisitCreate
) -> PropertyVisitResponse:
    """Schedule a new property visit for an existing buyer."""
    buyer_oid = _parse_object_id(payload.buyer_id, "buyer")
    await _ensure_buyer_exists(db, buyer_oid)

    doc_data = payload.model_dump(mode="python")
    doc_data["buyer_id"] = buyer_oid
    doc = prepare_insert_document(doc_data)

    result = await db[PROPERTY_VISITS_COLLECTION].insert_one(doc)
    created_doc = {"_id": result.inserted_id, **doc}
    return PropertyVisitResponse.model_validate(created_doc)


async def list_visits(
    db: AsyncDatabase,
    *,
    buyer_id: str | None = None,
    visit_status: VisitStatus | None = None,
) -> list[PropertyVisitResponse]:
    """List property visits with optional buyer_id and status filters."""
    query: dict[str, Any] = {}

    if buyer_id is not None:
        query["buyer_id"] = _parse_object_id(buyer_id, "buyer")

    if visit_status is not None:
        query["status"] = visit_status.value

    cursor = db[PROPERTY_VISITS_COLLECTION].find(query).sort("visit_date", 1)
    documents = await cursor.to_list(length=None)
    return [PropertyVisitResponse.model_validate(doc) for doc in documents]


async def get_visit_by_id(
    db: AsyncDatabase, visit_id: str
) -> PropertyVisitResponse:
    """Fetch a single property visit by ObjectId, or raise HTTP 404."""
    visit_oid = _parse_object_id(visit_id, "visit")
    doc = await db[PROPERTY_VISITS_COLLECTION].find_one({"_id": visit_oid})
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Property visit not found.",
        )
    return PropertyVisitResponse.model_validate(doc)


async def list_visits_for_buyer(
    db: AsyncDatabase, buyer_id: str
) -> list[PropertyVisitResponse]:
    """Fetch all property visits for an existing buyer."""
    buyer_oid = _parse_object_id(buyer_id, "buyer")
    await _ensure_buyer_exists(db, buyer_oid)

    cursor = (
        db[PROPERTY_VISITS_COLLECTION]
        .find({"buyer_id": buyer_oid})
        .sort("visit_date", 1)
    )
    documents = await cursor.to_list(length=None)
    return [PropertyVisitResponse.model_validate(doc) for doc in documents]


async def update_visit(
    db: AsyncDatabase, visit_id: str, payload: PropertyVisitUpdate
) -> PropertyVisitResponse:
    """Update a property visit (e.g. reschedule, status, or feedback)."""
    visit_oid = _parse_object_id(visit_id, "visit")
    raw_updates = payload.model_dump(mode="python", exclude_unset=True)

    if "buyer_id" in raw_updates and raw_updates["buyer_id"] is not None:
        buyer_oid = _parse_object_id(raw_updates["buyer_id"], "buyer")
        await _ensure_buyer_exists(db, buyer_oid)
        raw_updates["buyer_id"] = buyer_oid

    update_fields = prepare_update_document(raw_updates)
    updated_doc = await db[PROPERTY_VISITS_COLLECTION].find_one_and_update(
        {"_id": visit_oid},
        {"$set": update_fields},
        return_document=ReturnDocument.AFTER,
    )
    if updated_doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Property visit not found.",
        )
    return PropertyVisitResponse.model_validate(updated_doc)

