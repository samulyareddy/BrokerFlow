"""Pydantic v2 schemas for PropertyVisit entities."""

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import MongoResponseMixin, PyObjectId, UTCDatetime
from app.schemas.visit_feedback import VisitFeedback


class VisitStatus(str, Enum):
    """Allowed statuses for a property visit."""

    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    NO_SHOW = "no_show"


class PropertyVisitBase(BaseModel):
    """Shared fields for PropertyVisit creation and responses."""

    buyer_id: PyObjectId
    property_title: str = Field(min_length=1, max_length=200)
    property_address: str = Field(min_length=1, max_length=300)
    visit_date: UTCDatetime
    status: VisitStatus = Field(default=VisitStatus.SCHEDULED)
    feedback: VisitFeedback | None = Field(default=None)
    notes: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class PropertyVisitCreate(PropertyVisitBase):
    """Payload for creating a new PropertyVisit."""


class PropertyVisitUpdate(BaseModel):
    """Payload for partially updating a PropertyVisit."""

    buyer_id: PyObjectId | None = Field(default=None)
    property_title: str | None = Field(default=None, min_length=1, max_length=200)
    property_address: str | None = Field(default=None, min_length=1, max_length=300)
    visit_date: UTCDatetime | None = Field(default=None)
    status: VisitStatus | None = Field(default=None)
    feedback: VisitFeedback | None = Field(default=None)
    notes: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class PropertyVisitResponse(PropertyVisitBase, MongoResponseMixin):
    """API response schema for a PropertyVisit document."""

