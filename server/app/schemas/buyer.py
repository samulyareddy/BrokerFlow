"""Pydantic v2 schemas for Buyer entities."""

from enum import Enum

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.common import MongoResponseMixin, PhoneStr


class BuyerStatus(str, Enum):
    """Allowed lifecycle statuses for a buyer."""

    NEW = "new"
    ACTIVE = "active"
    NEGOTIATING = "negotiating"
    CLOSED = "closed"
    INACTIVE = "inactive"


class BuyerBase(BaseModel):
    """Shared fields for Buyer creation and responses."""

    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    phone: PhoneStr
    budget: float = Field(ge=0)
    preferred_locations: list[str] = Field(default_factory=list)
    property_type: str | None = Field(default=None, max_length=80)
    status: BuyerStatus = Field(default=BuyerStatus.ACTIVE)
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
    notes: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(str_strip_whitespace=True)


class BuyerResponse(BuyerBase, MongoResponseMixin):
    """API response schema for a Buyer document."""

