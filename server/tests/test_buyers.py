"""Mocked API tests for Buyer CRUD endpoints."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.main import create_app


def _build_test_client(mock_db: MagicMock) -> TestClient:
    """Create a TestClient with mocked lifespan MongoDB and overridden get_db."""
    settings = Settings(mongodb_uri=None, database_name="brokerflow_test")
    get_settings.cache_clear()
    with patch("app.core.database.get_settings", return_value=settings):
        app = create_app()
    app.dependency_overrides[get_db] = lambda: mock_db
    return TestClient(app)


def _sample_buyer_doc(oid: ObjectId | None = None) -> dict:
    now = datetime(2026, 12, 9, 10, 0, 0, tzinfo=UTC)
    return {
        "_id": oid or ObjectId(),
        "name": "Aarav Sharma",
        "email": "aarav@example.com",
        "phone": "+919876543210",
        "budget": 8500000.0,
        "preferred_locations": ["Indiranagar", "Whitefield"],
        "property_type": "3BHK Apartment",
        "status": "active",
        "notes": "Looking for east-facing unit.",
        "created_at": now,
        "updated_at": now,
    }


def test_create_buyer_success() -> None:
    """POST /api/buyers creates a buyer and returns serialized id and timestamps."""
    inserted_oid = ObjectId()
    mock_collection = MagicMock()
    mock_collection.insert_one = AsyncMock(
        return_value=MagicMock(inserted_id=inserted_oid)
    )
    mock_db = MagicMock()
    mock_db.__getitem__.return_value = mock_collection

    payload = {
        "name": "Aarav Sharma",
        "email": "aarav@example.com",
        "phone": "+91 98765-43210",
        "budget": 8500000,
        "preferred_locations": ["Indiranagar", "Whitefield"],
        "property_type": "3BHK Apartment",
        "status": "active",
        "notes": "Looking for east-facing unit.",
    }

    with _build_test_client(mock_db) as client:
        response = client.post("/api/buyers", json=payload)

    assert response.status_code == 201
    data = response.json()
    assert data["id"] == str(inserted_oid)
    assert data["name"] == "Aarav Sharma"
    assert data["phone"] == "+919876543210"
    assert isinstance(data["created_at"], str)
    assert isinstance(data["updated_at"], str)
    mock_collection.insert_one.assert_awaited_once()


def test_list_buyers_with_search_and_filters() -> None:
    """GET /api/buyers applies search, location, and stage filters."""
    doc = _sample_buyer_doc()
    mock_cursor = MagicMock()
    mock_cursor.sort.return_value = mock_cursor
    mock_cursor.to_list = AsyncMock(return_value=[doc])

    mock_collection = MagicMock()
    mock_collection.find.return_value = mock_cursor
    mock_db = MagicMock()
    mock_db.__getitem__.return_value = mock_collection

    with _build_test_client(mock_db) as client:
        response = client.get(
            "/api/buyers",
            params={"search": "Aarav", "location": "Indiranagar", "stage": "active"},
        )

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["id"] == str(doc["_id"])
    assert data[0]["name"] == "Aarav Sharma"

    mock_collection.find.assert_called_once_with(
        {
            "name": {"$regex": "Aarav", "$options": "i"},
            "preferred_locations": {"$regex": "Indiranagar", "$options": "i"},
            "status": "active",
        }
    )


def test_get_buyer_by_id_success_not_found_and_invalid() -> None:
    """GET /api/buyers/{buyer_id} handles found, 404 not found, and 400 invalid ID."""
    doc = _sample_buyer_doc()
    mock_collection = MagicMock()
    mock_collection.find_one = AsyncMock(side_effect=[doc, None])
    mock_db = MagicMock()
    mock_db.__getitem__.return_value = mock_collection

    with _build_test_client(mock_db) as client:
        ok_resp = client.get(f"/api/buyers/{doc['_id']}")
        missing_resp = client.get(f"/api/buyers/{ObjectId()}")
        invalid_resp = client.get("/api/buyers/not-a-valid-object-id")

    assert ok_resp.status_code == 200
    assert ok_resp.json()["id"] == str(doc["_id"])

    assert missing_resp.status_code == 404
    assert missing_resp.json()["detail"] == "Buyer not found."

    assert invalid_resp.status_code == 400
    assert invalid_resp.json()["detail"] == "Invalid buyer ID format."


def test_update_buyer_success_not_found_and_invalid() -> None:
    """PUT /api/buyers/{buyer_id} handles update, 404, 400 invalid ID, and 422 validation."""
    oid = ObjectId()
    updated_doc = _sample_buyer_doc(oid)
    updated_doc["status"] = "negotiating"
    updated_doc["budget"] = 9000000.0

    mock_collection = MagicMock()
    mock_collection.find_one_and_update = AsyncMock(side_effect=[updated_doc, None])
    mock_db = MagicMock()
    mock_db.__getitem__.return_value = mock_collection

    with _build_test_client(mock_db) as client:
        ok_resp = client.put(
            f"/api/buyers/{oid}",
            json={"status": "negotiating", "budget": 9000000},
        )
        missing_resp = client.put(
            f"/api/buyers/{ObjectId()}",
            json={"status": "closed"},
        )
        invalid_id_resp = client.put(
            "/api/buyers/bad-id",
            json={"status": "closed"},
        )
        invalid_body_resp = client.put(
            f"/api/buyers/{oid}",
            json={"budget": -500},
        )

    assert ok_resp.status_code == 200
    assert ok_resp.json()["status"] == "negotiating"
    assert ok_resp.json()["budget"] == 9000000.0

    assert missing_resp.status_code == 404
    assert invalid_id_resp.status_code == 400
    assert invalid_body_resp.status_code == 422


def test_delete_buyer_success_not_found_and_invalid() -> None:
    """DELETE /api/buyers/{buyer_id} handles delete, 404, and 400 invalid ID."""
    oid = ObjectId()
    mock_collection = MagicMock()
    mock_collection.delete_one = AsyncMock(
        side_effect=[MagicMock(deleted_count=1), MagicMock(deleted_count=0)]
    )
    mock_db = MagicMock()
    mock_db.__getitem__.return_value = mock_collection

    with _build_test_client(mock_db) as client:
        ok_resp = client.delete(f"/api/buyers/{oid}")
        missing_resp = client.delete(f"/api/buyers/{ObjectId()}")
        invalid_resp = client.delete("/api/buyers/invalid-oid")

    assert ok_resp.status_code == 200
    assert ok_resp.json()["id"] == str(oid)
    assert missing_resp.status_code == 404
    assert invalid_resp.status_code == 400

