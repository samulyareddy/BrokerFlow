"""Request and response validation for Broker Assistant."""

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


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
