"""Shared Pydantic v2 types, validators, and MongoDB response mixins."""

import re
from datetime import UTC, date, datetime
from typing import Annotated, Any

from bson import ObjectId
from pydantic import AliasChoices, BaseModel, BeforeValidator, ConfigDict, Field

_PHONE_SEPARATOR_RE = re.compile(r"[\s\-().]+")
_PHONE_VALID_RE = re.compile(r"^\+?[1-9]\d{6,14}$")


def validate_object_id(value: Any) -> str:
    """Validate and coerce a BSON ObjectId or hex string to a 24-char string."""
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, str):
        cleaned = value.strip()
        if ObjectId.is_valid(cleaned):
            return cleaned
    raise ValueError("Invalid MongoDB ObjectId.")


def validate_phone(value: Any) -> str:
    """Normalize and validate an international or local phone number."""
    if not isinstance(value, str):
        raise ValueError("Phone number must be a string.")
    normalized = _PHONE_SEPARATOR_RE.sub("", value.strip())
    if not _PHONE_VALID_RE.match(normalized):
        raise ValueError(
            "Phone number must contain 7 to 15 digits and an optional leading '+'."
        )
    return normalized


def parse_utc_datetime(value: Any) -> datetime:
    """Parse an ISO date/datetime or datetime object into timezone-aware UTC."""
    if isinstance(value, bool):
        raise ValueError("Invalid date or datetime value.")
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day, tzinfo=UTC)
    if isinstance(value, str):
        text = value.strip()
        if not text:
            raise ValueError("Date string cannot be empty.")
        try:
            parsed = datetime.fromisoformat(text)
            if parsed.tzinfo is None:
                return parsed.replace(tzinfo=UTC)
            return parsed.astimezone(UTC)
        except ValueError:
            try:
                parsed_date = date.fromisoformat(text)
                return datetime(
                    parsed_date.year, parsed_date.month, parsed_date.day, tzinfo=UTC
                )
            except ValueError as exc:
                raise ValueError("Invalid ISO date or datetime format.") from exc
    raise ValueError("Invalid date or datetime value.")


PyObjectId = Annotated[str, BeforeValidator(validate_object_id)]
PhoneStr = Annotated[str, BeforeValidator(validate_phone)]
UTCDatetime = Annotated[datetime, BeforeValidator(parse_utc_datetime)]


class MongoResponseMixin(BaseModel):
    """Base mixin for API responses backed by MongoDB documents."""

    id: PyObjectId = Field(validation_alias=AliasChoices("_id", "id"))
    created_at: UTCDatetime
    updated_at: UTCDatetime

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True,
        arbitrary_types_allowed=True,
    )

