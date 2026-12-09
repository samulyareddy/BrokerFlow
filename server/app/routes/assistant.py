"""Optional Broker Assistant API."""

from fastapi import APIRouter, Depends
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.database import get_db
from app.schemas.assistant import AssistantRequest, AssistantResponse
from app.services.assistant_service import answer

router = APIRouter(prefix="/api/assistant", tags=["Broker Assistant"])


@router.post("/chat", response_model=AssistantResponse, summary="Get grounded Broker Assistant help")
async def assistant_chat(payload: AssistantRequest, db: AsyncDatabase = Depends(get_db)) -> AssistantResponse:
    return await answer(db, get_settings(), payload)
