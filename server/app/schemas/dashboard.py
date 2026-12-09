"""Response schema for live dashboard analytics."""

from typing import Any

from pydantic import BaseModel, ConfigDict


class DashboardAnalytics(BaseModel):
    """Dashboard metrics and activity rows sourced from MongoDB."""

    metrics: dict[str, int]
    pipeline: list[dict[str, Any]]
    upcoming_follow_ups: list[dict[str, Any]]
    recent_activities: list[dict[str, Any]]

    model_config = ConfigDict(extra="forbid")
