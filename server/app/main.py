"""FastAPI application entry point for BrokerFlow."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import close_mongo_connection, connect_to_mongo
from app.routes.auth import router as auth_router
from app.routes.buyers import router as buyers_router
from app.routes.assistant import router as assistant_router
from app.routes.dashboard import router as dashboard_router
from app.routes.follow_ups import router as follow_ups_router
from app.routes.health import router as health_router
from app.routes.visits import router as visits_router


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
    """Manage startup and shutdown resources."""
    await connect_to_mongo(application)
    try:
        yield
    finally:
        await close_mongo_connection(application)


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        # allow_origins=settings.cors_origins,
        allow_origins=["http://localhost:5173","https://broker-flow-yofg.vercel.app"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health_router)
    application.include_router(auth_router)
    application.include_router(buyers_router)
    application.include_router(assistant_router)
    application.include_router(dashboard_router)
    application.include_router(visits_router)
    application.include_router(follow_ups_router)
    return application


app = create_app()
