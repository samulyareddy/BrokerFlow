"""Optional Broker Assistant API."""

from fastapi import APIRouter, Depends, Query, status
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.database import get_db
from app.schemas.assistant import (
    AssistantConversationCreate,
    AssistantConversationResponse,
    AssistantRequest,
    AssistantResponse,
)
from app.services import assistant_conversation_service
from app.services.assistant_service import answer

from app.core.security import get_current_user

router = APIRouter(
    prefix="/api/assistant",
    tags=["Broker Assistant"],
    dependencies=[Depends(get_current_user)],
)


@router.post("/chat", response_model=AssistantResponse, summary="Get grounded Broker Assistant help")
async def assistant_chat(payload: AssistantRequest, db: AsyncDatabase = Depends(get_db)) -> AssistantResponse:
    return await answer(db, get_settings(), payload)


@router.get("/conversations", response_model=list[AssistantConversationResponse], summary="List saved conversations for a buyer")
async def list_assistant_conversations(
    buyer_id: str = Query(min_length=24, max_length=24, pattern=r"^[a-fA-F0-9]{24}$"),
    db: AsyncDatabase = Depends(get_db),
) -> list[AssistantConversationResponse]:
    return await assistant_conversation_service.list_conversations(db, buyer_id)


@router.post(
    "/conversations",
    response_model=AssistantConversationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save a Broker Assistant conversation",
)
async def save_assistant_conversation(
    payload: AssistantConversationCreate,
    db: AsyncDatabase = Depends(get_db),
) -> AssistantConversationResponse:
    return await assistant_conversation_service.create_conversation(db, payload)


@router.put("/conversations/{conversation_id}", response_model=AssistantConversationResponse, summary="Update a saved conversation")
async def update_assistant_conversation(
    conversation_id: str,
    payload: AssistantConversationCreate,
    buyer_id: str = Query(min_length=24, max_length=24, pattern=r"^[a-fA-F0-9]{24}$"),
    db: AsyncDatabase = Depends(get_db),
) -> AssistantConversationResponse:
    if len(conversation_id) != 24 or any(char not in "0123456789abcdefABCDEF" for char in conversation_id):
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="Invalid conversation ID format.")
    return await assistant_conversation_service.update_conversation(db, conversation_id, buyer_id, payload)
