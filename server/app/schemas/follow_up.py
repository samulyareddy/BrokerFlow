"""Pydantic v2 schemas for FollowUp entities."""

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import MongoResponseMixin, PyObjectId, UTCDatetime


class FollowUpStatus(str, Enum):
    """Allowed statuses for a follow-up task."""

    PENDING = "pending"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    OVERDUE = "overdue"


class FollowUpChannel(str, Enum):
    """Allowed communication channels for a follow-up."""

    CALL = "call"
    EMAIL = "email"
    WHATSAPP = "whatsapp"
    MEETING = "meeting"


class FollowUpBase(BaseModel):
    """Shared fields for FollowUp creation and responses."""

    buyer_id: PyObjectId
    visit_id: PyObjectId | None = Field(default=None)
    due_date: UTCDatetime
    channel: FollowUpChannel = Field(default=FollowUpChannel.CALL)
    status: FollowUpStatus = Field(default=FollowUpStatus.PENDING)
    notes: str = Field(min_length=1, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class FollowUpCreate(FollowUpBase):
    """Payload for creating a new FollowUp."""


class FollowUpUpdate(BaseModel):
    """Payload for partially updating a FollowUp."""

    buyer_id: PyObjectId | None = Field(default=None)
    visit_id: PyObjectId | None = Field(default=None)
    due_date: UTCDatetime | None = Field(default=None)
    channel: FollowUpChannel | None = Field(default=None)
    status: FollowUpStatus | None = Field(default=None)
    notes: str | None = Field(default=None, min_length=1, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class FollowUpResponse(FollowUpBase, MongoResponseMixin):
    """API response schema for a FollowUp document."""

