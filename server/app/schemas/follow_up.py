"""Pydantic v2 schemas for FollowUp entities."""

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import MongoResponseMixin, PyObjectId, UTCDatetime


class FollowUpStatus(str, Enum):
    """Allowed statuses for a follow-up reminder (exactly three)."""

    PENDING = "Pending"
    COMPLETED = "Completed"
    CANCELLED = "Cancelled"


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
    purpose: str = Field(min_length=1, max_length=500)
    status: FollowUpStatus = Field(default=FollowUpStatus.PENDING)
    channel: FollowUpChannel = Field(default=FollowUpChannel.CALL)
    notes: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class FollowUpCreate(FollowUpBase):
    """Payload for creating a new FollowUp."""


class FollowUpUpdate(BaseModel):
    """Payload for partially updating a FollowUp."""

    buyer_id: PyObjectId | None = Field(default=None)
    visit_id: PyObjectId | None = Field(default=None)
    due_date: UTCDatetime | None = Field(default=None)
    purpose: str | None = Field(default=None, min_length=1, max_length=500)
    status: FollowUpStatus | None = Field(default=None)
    channel: FollowUpChannel | None = Field(default=None)
    notes: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class FollowUpResponse(FollowUpBase, MongoResponseMixin):
    """API response schema for a FollowUp document."""
