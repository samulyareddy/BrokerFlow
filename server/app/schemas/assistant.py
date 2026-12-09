"""Request and response validation for Broker Assistant."""

from enum import Enum

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import PyObjectId, UTCDatetime


class AssistantAction(str, Enum):
    REQUIREMENTS = "requirements"
    FEEDBACK = "feedback"
    FOLLOW_UP_DRAFT = "follow_up_draft"
    NEXT_ACTION = "next_action"


class AssistantRequest(BaseModel):
    buyer_id: str = Field(min_length=24, max_length=24, pattern=r"^[a-fA-F0-9]{24}$")
    action: AssistantAction
    visit_id: str | None = Field(default=None, min_length=24, max_length=24, pattern=r"^[a-fA-F0-9]{24}$")

    model_config = ConfigDict(extra="forbid")


class AssistantResponse(BaseModel):
    action: AssistantAction
    content: str = Field(min_length=1, max_length=6000)
    source: str
    label: str

    model_config = ConfigDict(extra="forbid")


class AssistantMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=6000)
    label: str | None = Field(default=None, max_length=100)

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class AssistantConversationCreate(BaseModel):
    buyer_id: PyObjectId
    visit_id: PyObjectId | None = None
    messages: list[AssistantMessage] = Field(min_length=1, max_length=100)

    model_config = ConfigDict(extra="forbid")


class AssistantConversationResponse(BaseModel):
    id: PyObjectId = Field(validation_alias="_id")
    buyer_id: PyObjectId
    visit_id: PyObjectId | None = None
    title: str
    messages: list[AssistantMessage]
    created_at: UTCDatetime
    updated_at: UTCDatetime

    model_config = ConfigDict(extra="forbid", populate_by_name=True)
