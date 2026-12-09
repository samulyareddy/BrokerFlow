"""Asynchronous PyMongo client and database lifecycle management."""

import logging
from fastapi import FastAPI, HTTPException, Request, status
from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


def create_mongo_client(settings: Settings) -> AsyncMongoClient:
    """Create an AsyncMongoClient after validating MONGODB_URI."""
    if not settings.mongodb_uri or not settings.mongodb_uri.strip():
        raise ValueError("MONGODB_URI environment variable is not configured.")

    return AsyncMongoClient(
        settings.mongodb_uri,
        serverSelectionTimeoutMS=settings.mongodb_server_selection_timeout_ms,
    )


async def connect_to_mongo(
    app: FastAPI, settings: Settings | None = None
) -> AsyncDatabase | None:
    """Initialize AsyncMongoClient on app.state and verify connectivity."""
    cfg = settings or get_settings()
    app.state.mongo_client = None
    app.state.db = None

    try:
        client = create_mongo_client(cfg)
    except ValueError:
        logger.warning("MONGODB_URI is not set; starting without database connection.")
        app.state.db_status = "not_configured"
        return None

    app.state.mongo_client = client
    app.state.db = client[cfg.database_name]

    try:
        await client.admin.command("ping")
        app.state.db_status = "connected"
        logger.info("Connected to MongoDB database '%s'.", cfg.database_name)
    except (PyMongoError, OSError) as exc:
        app.state.db_status = "disconnected"
        logger.error(
            "MongoDB ping failed during startup (%s).",
            type(exc).__name__,
        )

    return app.state.db


async def close_mongo_connection(app: FastAPI) -> None:
    """Close the AsyncMongoClient stored on app.state."""
    client: AsyncMongoClient | None = getattr(app.state, "mongo_client", None)
    if client is not None:
        await client.close()
        logger.info("Closed MongoDB client connection.")

    app.state.mongo_client = None
    app.state.db = None
    app.state.db_status = "disconnected"


async def check_database_health(app: FastAPI) -> str:
    """Ping MongoDB and return sanitized status without exposing credentials."""
    client: AsyncMongoClient | None = getattr(app.state, "mongo_client", None)
    if client is None:
        return getattr(app.state, "db_status", "not_configured")

    try:
        await client.admin.command("ping")
        app.state.db_status = "connected"
        return "connected"
    except (PyMongoError, OSError) as exc:
        app.state.db_status = "disconnected"
        logger.warning("MongoDB health check failed (%s).", type(exc).__name__)
        return "disconnected"


def get_db(request: Request) -> AsyncDatabase:
    """FastAPI dependency providing the active AsyncDatabase instance."""
    db: AsyncDatabase | None = getattr(request.app.state, "db", None)
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is unavailable.",
        )
    return db
