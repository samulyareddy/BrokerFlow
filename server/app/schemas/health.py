"""Health check response schema."""

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    """Response model for the GET /health endpoint."""

    status: str
    service: str
    version: str
    environment: str
    database: str

    model_config = ConfigDict(frozen=True)
