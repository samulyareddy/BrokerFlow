"""Pydantic v2 schemas for Buyer entities."""

from enum import Enum

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.common import MongoResponseMixin, PhoneStr


class BuyerStatus(str, Enum):
    """Allowed sales pipeline stages for a buyer."""

    NEW_LEAD = "New Lead"
    CONTACTED = "Contacted"
    VISIT_SCHEDULED = "Visit Scheduled"
    VISIT_COMPLETED = "Visit Completed"
    NEGOTIATION = "Negotiation"
    CLOSED = "Closed"
    LOST = "Lost"


class BuyerBase(BaseModel):
    """Shared fields for Buyer creation and responses."""

    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    phone: PhoneStr
    budget: float = Field(ge=0)
    preferred_locations: list[str] = Field(default_factory=list)
    property_type: str | None = Field(default=None, max_length=80)
    status: BuyerStatus = Field(default=BuyerStatus.NEW_LEAD)
    next_action: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class BuyerCreate(BuyerBase):
    """Payload for creating a new Buyer."""


class BuyerUpdate(BaseModel):
    """Payload for partially updating a Buyer."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    email: EmailStr | None = Field(default=None)
    phone: PhoneStr | None = Field(default=None)
    budget: float | None = Field(default=None, ge=0)
    preferred_locations: list[str] | None = Field(default=None)
    property_type: str | None = Field(default=None, max_length=80)
    status: BuyerStatus | None = Field(default=None)
    next_action: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class BuyerStageUpdate(BaseModel):
    """Payload for updating a Buyer's sales pipeline stage."""

    status: BuyerStatus


class BuyerResponse(BuyerBase, MongoResponseMixin):
    """API response schema for a Buyer document."""
