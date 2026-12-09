"""Mocked unit tests for AsyncMongoClient connection, missing URI, and lifespan."""

import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import FastAPI, HTTPException
from pymongo.errors import ServerSelectionTimeoutError
from starlette.requests import Request

from app.core.config import Settings, get_settings
from app.core.database import (
    close_mongo_connection,
    connect_to_mongo,
    create_mongo_client,
    get_db,
)
from app.main import create_app


def _make_mock_client(ping_side_effect: Exception | None = None) -> MagicMock:
    mock_client = MagicMock()
    mock_client.admin.command = AsyncMock(
        return_value={"ok": 1}, side_effect=ping_side_effect
    )
    mock_client.close = AsyncMock()
    mock_client.__getitem__.return_value = MagicMock(name="brokerflow_db")
    return mock_client


def test_create_mongo_client_missing_uri_raises() -> None:
    """Missing or blank MONGODB_URI should raise ValueError."""
    for bad_uri in (None, "", "   "):
        settings = Settings(mongodb_uri=bad_uri, database_name="brokerflow")
        with pytest.raises(ValueError, match="MONGODB_URI"):
            create_mongo_client(settings)


def test_connect_and_close_mongo_success() -> None:
    """connect_to_mongo initializes app.state and close_mongo_connection closes it."""
    app = FastAPI()
    settings = Settings(
        mongodb_uri="mongodb://localhost:27017", database_name="brokerflow_test"
    )
    mock_client = _make_mock_client()

    async def _run() -> None:
        with patch("app.core.database.AsyncMongoClient", return_value=mock_client) as cls:
            db = await connect_to_mongo(app, settings=settings)
            cls.assert_called_once_with(
                "mongodb://localhost:27017",
                serverSelectionTimeoutMS=settings.mongodb_server_selection_timeout_ms,
            )
            assert db is mock_client["brokerflow_test"]
            assert app.state.mongo_client is mock_client
            assert app.state.db is db
            assert app.state.db_status == "connected"
            mock_client.admin.command.assert_awaited_once_with("ping")

            await close_mongo_connection(app)
            mock_client.close.assert_awaited_once()
            assert app.state.mongo_client is None
            assert app.state.db is None

    asyncio.run(_run())


def test_connect_to_mongo_missing_uri_sets_not_configured() -> None:
    """connect_to_mongo handles missing URI gracefully without crashing."""
    app = FastAPI()
    settings = Settings(mongodb_uri=None, database_name="brokerflow_test")

    async def _run() -> None:
        db = await connect_to_mongo(app, settings=settings)
        assert db is None
        assert app.state.mongo_client is None
        assert app.state.db is None
        assert app.state.db_status == "not_configured"

    asyncio.run(_run())


def test_connect_to_mongo_ping_failure_sets_disconnected() -> None:
    """connect_to_mongo handles PyMongoError during startup ping gracefully."""
    app = FastAPI()
    settings = Settings(
        mongodb_uri="mongodb://user:pass@localhost:27017",
        database_name="brokerflow_test",
    )
    mock_client = _make_mock_client(
        ping_side_effect=ServerSelectionTimeoutError("timed out")
    )

    async def _run() -> None:
        with patch("app.core.database.AsyncMongoClient", return_value=mock_client):
            await connect_to_mongo(app, settings=settings)
            assert app.state.mongo_client is mock_client
            assert app.state.db_status == "disconnected"
            await close_mongo_connection(app)

    asyncio.run(_run())


def test_get_db_dependency_returns_db_or_raises_503() -> None:
    """get_db returns app.state.db when connected and raises 503 when unavailable."""
    app = FastAPI()
    scope = {"type": "http", "app": app, "headers": []}
    request = Request(scope)

    app.state.db = None
    with pytest.raises(HTTPException) as exc_info:
        get_db(request)
    assert exc_info.value.status_code == 503

    fake_db = MagicMock()
    app.state.db = fake_db
    assert get_db(request) is fake_db


def test_lifespan_startup_and_shutdown() -> None:
    """FastAPI lifespan connects on startup and closes AsyncMongoClient on shutdown."""
    settings = Settings(
        mongodb_uri="mongodb://localhost:27017", database_name="brokerflow_test"
    )
    mock_client = _make_mock_client()

    async def _run() -> None:
        get_settings.cache_clear()
        try:
            with (
                patch("app.core.database.get_settings", return_value=settings),
                patch("app.core.database.AsyncMongoClient", return_value=mock_client),
            ):
                app = create_app()
                async with app.router.lifespan_context(app):
                    assert app.state.mongo_client is mock_client
                    assert app.state.db is mock_client["brokerflow_test"]
                    assert app.state.db_status == "connected"

                mock_client.close.assert_awaited_once()
                assert app.state.mongo_client is None
                assert app.state.db is None
        finally:
            get_settings.cache_clear()

    asyncio.run(_run())

