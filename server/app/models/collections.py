"""MongoDB collection names and document conventions for BrokerFlow."""

from datetime import UTC, datetime
from typing import Any

from bson import ObjectId

USERS_COLLECTION = "users"
BUYERS_COLLECTION = "buyers"
PROPERTY_VISITS_COLLECTION = "property_visits"
VISIT_FEEDBACK_COLLECTION = "visit_feedback"
FOLLOW_UPS_COLLECTION = "follow_ups"
ASSISTANT_CONVERSATIONS_COLLECTION = "assistant_conversations"


def utc_now() -> datetime:
    """Return the current timezone-aware UTC datetime."""
    return datetime.now(UTC)


def to_object_id(value: str | ObjectId) -> ObjectId:
    """Convert a valid 24-character hex string or ObjectId into a BSON ObjectId."""
    if isinstance(value, ObjectId):
        return value
    if isinstance(value, str) and ObjectId.is_valid(value):
        return ObjectId(value)
    raise ValueError(f"Invalid ObjectId: {value!r}")


def prepare_insert_document(data: dict[str, Any]) -> dict[str, Any]:
    """Attach standard UTC timestamps to a new MongoDB document."""
    now = utc_now()
    doc = dict(data)
    doc.setdefault("created_at", now)
    doc.setdefault("updated_at", now)
    return doc


def prepare_update_document(data: dict[str, Any]) -> dict[str, Any]:
    """Strip None fields and refresh updated_at for partial MongoDB updates."""
    doc = {key: value for key, value in data.items() if value is not None}
    doc["updated_at"] = utc_now()
    return doc

