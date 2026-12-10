"""Dashboard analytics API."""

from fastapi import APIRouter, Depends
from pymongo.asynchronous.database import AsyncDatabase

from app.core.database import get_db
from app.schemas.dashboard import DashboardAnalytics
from app.services.dashboard_service import get_dashboard_analytics

from app.core.security import get_current_user

router = APIRouter(
    prefix="/api/dashboard",
    tags=["Dashboard"],
    dependencies=[Depends(get_current_user)],
)


@router.get("/analytics", response_model=DashboardAnalytics, summary="Get live dashboard analytics")
async def dashboard_analytics(db: AsyncDatabase = Depends(get_db)) -> DashboardAnalytics:
    return await get_dashboard_analytics(db)
