"""Pydantic v2 schema for Buyer Activity Timeline events."""

from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import UTCDatetime


class TimelineEventType(str, Enum):
    """Supported verifiable CRM activity types on a buyer's timeline."""

    BUYER_CREATED = "buyer_created"
    STAGE_CHANGED = "stage_changed"
    VISIT_SCHEDULED = "visit_scheduled"
    VISIT_COMPLETED = "visit_completed"
    VISIT_CANCELLED = "visit_cancelled"
    VISIT_NO_SHOW = "visit_no_show"
    FEEDBACK_SUBMITTED = "feedback_submitted"
    FOLLOW_UP_CREATED = "follow_up_created"
    FOLLOW_UP_COMPLETED = "follow_up_completed"
    FOLLOW_UP_CANCELLED = "follow_up_cancelled"


class TimelineEvent(BaseModel):
    """Single chronological activity item for a buyer."""

    id: str
    event_type: TimelineEventType
    title: str
    description: str
    timestamp: UTCDatetime
    metadata: dict[str, Any] = Field(default_factory=dict)

    model_config = ConfigDict(frozen=True)

