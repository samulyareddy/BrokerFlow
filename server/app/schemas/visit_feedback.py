"""Pydantic v2 schemas for VisitFeedback."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import MongoResponseMixin, PyObjectId


class VisitFeedback(BaseModel):
    """Structured feedback for a property visit with exactly three fields."""

    property_feedback: str = Field(min_length=1, max_length=1000)
    location_feedback: str = Field(min_length=1, max_length=1000)
    budget_feedback: str = Field(min_length=1, max_length=1000)

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class VisitFeedbackResponse(VisitFeedback, MongoResponseMixin):
    """API response schema for a persisted VisitFeedback document."""

    visit_id: PyObjectId
    buyer_id: PyObjectId
