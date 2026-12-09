"""Service layer for API and database health status."""

from fastapi import FastAPI

from app.core.config import get_settings
from app.core.database import check_database_health
from app.schemas.health import HealthResponse


async def get_health_status(app: FastAPI) -> HealthResponse:
    """Build the current service and database health payload."""
    settings = get_settings()
    db_status = await check_database_health(app)
    app_status = "ok" if db_status == "connected" else "degraded"
    return HealthResponse(
        status=app_status,
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
        database=db_status,
    )
