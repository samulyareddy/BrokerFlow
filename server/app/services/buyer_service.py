"""Service layer for Buyer CRUD operations in MongoDB."""

import re
from typing import Any

from fastapi import HTTPException, status
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.models.collections import (
    BUYERS_COLLECTION,
    prepare_insert_document,
    prepare_update_document,
    to_object_id,
)
from app.schemas.buyer import BuyerCreate, BuyerResponse, BuyerStatus, BuyerUpdate


def _parse_buyer_object_id(buyer_id: str):
    """Validate and convert a buyer_id string to ObjectId, raising HTTP 400 on failure."""
    try:
        return to_object_id(buyer_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid buyer ID format.",
        ) from exc


async def create_buyer(db: AsyncDatabase, payload: BuyerCreate) -> BuyerResponse:
    """Insert a new Buyer document and return the created BuyerResponse."""
    doc = prepare_insert_document(payload.model_dump(mode="python"))
    result = await db[BUYERS_COLLECTION].insert_one(doc)
    created_doc = {"_id": result.inserted_id, **doc}
    return BuyerResponse.model_validate(created_doc)


async def list_buyers(
    db: AsyncDatabase,
    *,
    search: str | None = None,
    location: str | None = None,
    stage: BuyerStatus | None = None,
) -> list[BuyerResponse]:
    """List buyers with optional name search, preferred location, and stage filters."""
    query: dict[str, Any] = {}

    if search and search.strip():
        query["name"] = {"$regex": re.escape(search.strip()), "$options": "i"}

    if location and location.strip():
        query["preferred_locations"] = {
            "$regex": re.escape(location.strip()),
            "$options": "i",
        }

    if stage is not None:
        query["status"] = stage.value

    cursor = db[BUYERS_COLLECTION].find(query).sort("created_at", -1)
    documents = await cursor.to_list(length=None)
    return [BuyerResponse.model_validate(doc) for doc in documents]


async def get_buyer_by_id(db: AsyncDatabase, buyer_id: str) -> BuyerResponse:
    """Fetch a single Buyer by ObjectId string, or raise HTTP 404."""
    oid = _parse_buyer_object_id(buyer_id)
    doc = await db[BUYERS_COLLECTION].find_one({"_id": oid})
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyer not found.",
        )
    return BuyerResponse.model_validate(doc)


async def update_buyer(
    db: AsyncDatabase, buyer_id: str, payload: BuyerUpdate
) -> BuyerResponse:
    """Update an existing Buyer document and return the updated BuyerResponse."""
    oid = _parse_buyer_object_id(buyer_id)
    update_fields = prepare_update_document(
        payload.model_dump(mode="python", exclude_unset=True)
    )
    updated_doc = await db[BUYERS_COLLECTION].find_one_and_update(
        {"_id": oid},
        {"$set": update_fields},
        return_document=ReturnDocument.AFTER,
    )
    if updated_doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyer not found.",
        )
    return BuyerResponse.model_validate(updated_doc)


async def update_buyer_stage(
    db: AsyncDatabase, buyer_id: str, stage: BuyerStatus
) -> BuyerResponse:
    """Safely update a Buyer's pipeline stage and record stage history."""
    oid = _parse_buyer_object_id(buyer_id)
    update_fields = prepare_update_document({"status": stage.value})
    history_entry = {
        "to_stage": stage.value,
        "changed_at": update_fields["updated_at"],
    }
    updated_doc = await db[BUYERS_COLLECTION].find_one_and_update(
        {"_id": oid},
        {"$set": update_fields, "$push": {"stage_history": history_entry}},
        return_document=ReturnDocument.AFTER,
    )
    if updated_doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyer not found.",
        )
    return BuyerResponse.model_validate(updated_doc)


async def delete_buyer(db: AsyncDatabase, buyer_id: str) -> dict[str, str]:
    """Delete a Buyer document by ObjectId string, or raise HTTP 404."""
    oid = _parse_buyer_object_id(buyer_id)
    result = await db[BUYERS_COLLECTION].delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyer not found.",
        )
    return {"message": "Buyer deleted successfully.", "id": buyer_id}

