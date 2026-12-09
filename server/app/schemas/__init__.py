"""Pydantic v2 request and response schemas package."""

from app.schemas.buyer import (
    BuyerCreate,
    BuyerResponse,
    BuyerStageUpdate,
    BuyerStatus,
    BuyerUpdate,
)
from app.schemas.common import MongoResponseMixin, PhoneStr, PyObjectId, UTCDatetime
from app.schemas.follow_up import (
    FollowUpChannel,
    FollowUpCreate,
    FollowUpResponse,
    FollowUpStatus,
    FollowUpUpdate,
)
from app.schemas.health import HealthResponse
from app.schemas.property_visit import (
    PropertyVisitCreate,
    PropertyVisitResponse,
    PropertyVisitUpdate,
    VisitStatus,
)
from app.schemas.timeline import TimelineEvent, TimelineEventType
from app.schemas.visit_feedback import VisitFeedback, VisitFeedbackResponse

__all__ = [
    "BuyerCreate",
    "BuyerResponse",
    "BuyerStageUpdate",
    "BuyerStatus",
    "BuyerUpdate",
    "FollowUpChannel",
    "FollowUpCreate",
    "FollowUpResponse",
    "FollowUpStatus",
    "FollowUpUpdate",
    "HealthResponse",
    "MongoResponseMixin",
    "PhoneStr",
    "PropertyVisitCreate",
    "PropertyVisitResponse",
    "PropertyVisitUpdate",
    "PyObjectId",
    "TimelineEvent",
    "TimelineEventType",
    "UTCDatetime",
    "VisitFeedback",
    "VisitFeedbackResponse",
    "VisitStatus",
]
