"""Tests for the health check endpoint with mocked MongoDB connectivity."""

from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from pymongo.errors import ConnectionFailure

from app.core.config import Settings, get_settings
from app.main import create_app


def _make_mock_client(ping_side_effect: Exception | None = None) -> MagicMock:
    mock_client = MagicMock()
    mock_client.admin.command = AsyncMock(
        return_value={"ok": 1}, side_effect=ping_side_effect
    )
    mock_client.close = AsyncMock()
    mock_client.__getitem__.return_value = MagicMock(name="mock_database")
    return mock_client


def test_health_endpoint_connected() -> None:
    """Verify GET /health returns status='ok' and database='connected' when ping succeeds."""
    secret_uri = "mongodb+srv://admin:supersecret@cluster.example.com"
    settings = Settings(mongodb_uri=secret_uri, database_name="brokerflow_test")
    mock_client = _make_mock_client()

    get_settings.cache_clear()
    try:
        with (
            patch("app.core.database.get_settings", return_value=settings),
            patch("app.core.database.AsyncMongoClient", return_value=mock_client),
        ):
            app = create_app()
            with TestClient(app) as client:
                response = client.get("/health")
    finally:
        get_settings.cache_clear()

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "BrokerFlow API"
    assert payload["database"] == "connected"
    assert "supersecret" not in response.text
    assert "admin" not in response.text


def test_cors_uses_configured_origins() -> None:
    """Verify configured frontend origins are accepted by the CORS middleware."""
    frontend_origin = "https://broker-flow-yofg.vercel.app"
    settings = Settings(cors_origins=[frontend_origin])
    mock_client = _make_mock_client()

    get_settings.cache_clear()
    try:
        with (
            patch("app.core.database.get_settings", return_value=settings),
            patch("app.core.database.AsyncMongoClient", return_value=mock_client),
        ):
            app = create_app()
            with TestClient(app) as client:
                response = client.options(
                    "/api/dashboard/analytics",
                    headers={
                        "Origin": frontend_origin,
                        "Access-Control-Request-Method": "GET",
                    },
                )
    finally:
        get_settings.cache_clear()

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == frontend_origin


def test_health_endpoint_disconnected() -> None:
    """Verify GET /health reports database='disconnected' without leaking credentials."""
    secret_uri = "mongodb://dbuser:topsecret@localhost:27017"
    settings = Settings(mongodb_uri=secret_uri, database_name="brokerflow_test")
    mock_client = _make_mock_client(
        ping_side_effect=ConnectionFailure(f"Failed to connect to {secret_uri}")
    )

    get_settings.cache_clear()
    try:
        with (
            patch("app.core.database.get_settings", return_value=settings),
            patch("app.core.database.AsyncMongoClient", return_value=mock_client),
        ):
            app = create_app()
            with TestClient(app) as client:
                response = client.get("/health")
    finally:
        get_settings.cache_clear()

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "degraded"
    assert payload["database"] == "disconnected"
    assert "topsecret" not in response.text
    assert "dbuser" not in response.text


def test_health_endpoint_missing_uri() -> None:
    """Verify GET /health reports database='not_configured' when MONGODB_URI is unset."""
    settings = Settings(mongodb_uri=None, database_name="brokerflow_test")

    get_settings.cache_clear()
    try:
        with patch("app.core.database.get_settings", return_value=settings):
            app = create_app()
            with TestClient(app) as client:
                response = client.get("/health")
    finally:
        get_settings.cache_clear()

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "degraded"
    assert payload["database"] == "not_configured"
