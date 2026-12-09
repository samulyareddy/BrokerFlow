"""MongoDB persistence for per-buyer Broker Assistant conversations."""

from typing import Any

from bson import ObjectId
from fastapi import HTTPException, status
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase

from app.models.collections import (
    ASSISTANT_CONVERSATIONS_COLLECTION,
    BUYERS_COLLECTION,
    PROPERTY_VISITS_COLLECTION,
    prepare_insert_document,
    utc_now,
)
from app.schemas.assistant import (
    AssistantConversationCreate,
    AssistantConversationResponse,
)


async def _ensure_buyer(db: AsyncDatabase, buyer_id: str) -> ObjectId:
    buyer_oid = ObjectId(buyer_id)
    buyer = await db[BUYERS_COLLECTION].find_one({"_id": buyer_oid}, {"_id": 1})
    if buyer is None:
        raise HTTPException(status_code=404, detail="Buyer not found.")
    return buyer_oid


async def _validate_visit(
    db: AsyncDatabase, visit_id: str | None, buyer_oid: ObjectId
) -> ObjectId | None:
    if not visit_id:
        return None
    visit_oid = ObjectId(visit_id)
    visit = await db[PROPERTY_VISITS_COLLECTION].find_one(
        {"_id": visit_oid, "buyer_id": buyer_oid}, {"_id": 1}
    )
    if visit is None:
        raise HTTPException(status_code=404, detail="Visit not found for this buyer.")
    return visit_oid


def _conversation_title(messages: list[dict[str, Any]]) -> str:
    first_user_message = next(
        (message["content"] for message in messages if message["role"] == "user"),
        "Assistant conversation",
    )
    return first_user_message[:120]


async def list_conversations(
    db: AsyncDatabase, buyer_id: str
) -> list[AssistantConversationResponse]:
    buyer_oid = await _ensure_buyer(db, buyer_id)
    docs = await (
        db[ASSISTANT_CONVERSATIONS_COLLECTION]
        .find({"buyer_id": buyer_oid})
        .sort("updated_at", -1)
        .limit(100)
        .to_list(length=100)
    )
    return [AssistantConversationResponse.model_validate(doc) for doc in docs]


async def create_conversation(
    db: AsyncDatabase, payload: AssistantConversationCreate
) -> AssistantConversationResponse:
    buyer_oid = await _ensure_buyer(db, payload.buyer_id)
    visit_oid = await _validate_visit(db, payload.visit_id, buyer_oid)
    messages = [message.model_dump() for message in payload.messages]
    doc = prepare_insert_document({
        "buyer_id": buyer_oid,
        "visit_id": visit_oid,
        "title": _conversation_title(messages),
        "messages": messages,
    })
    result = await db[ASSISTANT_CONVERSATIONS_COLLECTION].insert_one(doc)
    return AssistantConversationResponse.model_validate({"_id": result.inserted_id, **doc})


async def update_conversation(
    db: AsyncDatabase,
    conversation_id: str,
    buyer_id: str,
    payload: AssistantConversationCreate,
) -> AssistantConversationResponse:
    buyer_oid = await _ensure_buyer(db, buyer_id)
    visit_oid = await _validate_visit(db, payload.visit_id, buyer_oid)
    if ObjectId(payload.buyer_id) != buyer_oid:
        raise HTTPException(status_code=400, detail="Conversation buyer does not match.")
    messages = [message.model_dump() for message in payload.messages]
    doc = await db[ASSISTANT_CONVERSATIONS_COLLECTION].find_one_and_update(
        {"_id": ObjectId(conversation_id), "buyer_id": buyer_oid},
        {"$set": {
            "messages": messages,
            "title": _conversation_title(messages),
            "visit_id": visit_oid,
            "updated_at": utc_now(),
        }},
        return_document=ReturnDocument.AFTER,
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return AssistantConversationResponse.model_validate(doc)
