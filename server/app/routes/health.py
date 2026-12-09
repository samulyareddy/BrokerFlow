"""Health check route."""

from fastapi import APIRouter, Request

from app.schemas.health import HealthResponse
from app.services.health_service import get_health_status

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse, summary="Service health check")
async def health_check(request: Request) -> HealthResponse:
    """Return application and database health metadata without credentials."""
    return await get_health_status(request.app)
