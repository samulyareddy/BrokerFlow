"""Pydantic v2 schema for VisitFeedback."""

from pydantic import BaseModel, ConfigDict, Field


class VisitFeedback(BaseModel):
    """Structured feedback for a property visit with exactly three fields."""

    property_feedback: str = Field(min_length=1, max_length=1000)
    location_feedback: str = Field(min_length=1, max_length=1000)
    budget_feedback: str = Field(min_length=1, max_length=1000)

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

