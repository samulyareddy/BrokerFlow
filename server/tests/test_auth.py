"""Signup, login, and protected-route authentication tests."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.security import hash_password
from app.main import create_app
from app.models.collections import USERS_COLLECTION


def _client(mock_db: MagicMock) -> TestClient:
    settings = Settings(
        mongodb_uri=None,
        database_name="brokerflow_test",
        jwt_secret="test-jwt-secret",
        access_token_expire_minutes=30,
    )
    get_settings.cache_clear()
    with patch("app.core.database.get_settings", return_value=settings):
        app = create_app()
    app.dependency_overrides[get_db] = lambda: mock_db
    return TestClient(app)


def _user_collection(existing: dict | None = None) -> MagicMock:
    collection = MagicMock()
    collection.create_index = AsyncMock()
    collection.find_one = AsyncMock(return_value=existing)
    collection.insert_one = AsyncMock(return_value=MagicMock(inserted_id=ObjectId()))
    return collection


def test_signup_login_and_current_user() -> None:
    """A new account can sign up, log in, and read its profile."""
    inserted_id = ObjectId()
    stored: dict = {}

    async def insert_one(document: dict):
        stored["doc"] = {**document, "_id": inserted_id}
        return MagicMock(inserted_id=inserted_id)

    async def find_one(query: dict):
        document = stored.get("doc")
        if document is None:
            return None
        if query.get("email") == document["email"] or query.get("_id") == inserted_id:
            return document
        return None

    collection = _user_collection()
    collection.insert_one = AsyncMock(side_effect=insert_one)
    collection.find_one = AsyncMock(side_effect=find_one)
    database = MagicMock()
    database.__getitem__.return_value = collection

    with _client(database) as client:
        created = client.post(
            "/api/auth/signup",
            json={
                "full_name": "  Siri Chandana  ",
                "email": "Siri@Example.com",
                "password": "correct-horse",
            },
        )
        token = created.json()["access_token"]
        profile = client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        signed_in = client.post(
            "/api/auth/login",
            json={"email": "siri@example.com", "password": "correct-horse"},
        )
        rejected = client.post(
            "/api/auth/login",
            json={"email": "siri@example.com", "password": "wrong-password"},
        )

    assert created.status_code == 201
    assert created.json()["token_type"] == "bearer"
    assert created.json()["user"]["email"] == "siri@example.com"
    assert created.json()["user"]["full_name"] == "Siri Chandana"
    assert "password" not in created.text
    assert profile.status_code == 200
    assert profile.json()["id"] == str(inserted_id)
    assert signed_in.status_code == 200
    assert signed_in.json()["access_token"]
    assert rejected.status_code == 401
    assert rejected.json()["detail"] == "Invalid email or password."
    collection.create_index.assert_awaited()


def test_signup_rejects_duplicate_email_and_short_password() -> None:
    """Duplicate emails conflict, and short passwords are rejected."""
    now = datetime(2026, 12, 10, tzinfo=UTC)
    existing = {
        "_id": ObjectId(),
        "full_name": "Existing Agent",
        "email": "agent@example.com",
        "password_hash": hash_password("correct-horse"),
        "created_at": now,
        "updated_at": now,
    }
    collection = _user_collection(existing)
    database = MagicMock()
    database.__getitem__.return_value = collection

    with _client(database) as client:
        duplicate = client.post(
            "/api/auth/signup",
            json={
                "full_name": "Another Agent",
                "email": "agent@example.com",
                "password": "correct-horse",
            },
        )
        short_password = client.post(
            "/api/auth/signup",
            json={
                "full_name": "New Agent",
                "email": "new@example.com",
                "password": "short",
            },
        )

    assert duplicate.status_code == 409
    assert short_password.status_code == 422
    collection.insert_one.assert_not_awaited()


def test_protected_routes_require_a_token() -> None:
    """CRM routes reject anonymous requests, while health stays public."""
    database = MagicMock()
    database.__getitem__.return_value = _user_collection()

    with _client(database) as client:
        buyers = client.get("/api/buyers")
        health = client.get("/health")
        current = client.get("/api/auth/me")

    assert buyers.status_code == 401
    assert current.status_code == 401
    assert health.status_code == 200
    assert USERS_COLLECTION == "users"
