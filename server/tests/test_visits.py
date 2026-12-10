"""Mocked API tests for Property Visit Scheduling endpoints."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.main import create_app
from tests.auth_helpers import bypass_auth
from app.models.collections import BUYERS_COLLECTION, PROPERTY_VISITS_COLLECTION


def _build_test_client(mock_db: MagicMock) -> TestClient:
    """Create a TestClient with mocked lifespan MongoDB and overridden get_db."""
    settings = Settings(mongodb_uri=None, database_name="brokerflow_test")
    get_settings.cache_clear()
    with patch("app.core.database.get_settings", return_value=settings):
        app = create_app()
    app.dependency_overrides[get_db] = lambda: mock_db
    bypass_auth(app)
    return TestClient(app)


def _mock_db_with_collections(
    buyers_col: MagicMock | None = None,
    visits_col: MagicMock | None = None,
) -> MagicMock:
    buyers = buyers_col or MagicMock()
    visits = visits_col or MagicMock()
    db = MagicMock()
    db.__getitem__.side_effect = lambda name: (
        buyers if name == BUYERS_COLLECTION else visits
    )
    return db


def _sample_visit_doc(
    visit_oid: ObjectId | None = None, buyer_oid: ObjectId | None = None
) -> dict:
    now = datetime(2026, 12, 9, 10, 0, 0, tzinfo=UTC)
    return {
        "_id": visit_oid or ObjectId(),
        "buyer_id": buyer_oid or ObjectId(),
        "property_title": "Skyline Residency 402",
        "property_address": "12 MG Road, Bengaluru",
        "visit_date": datetime(2026, 12, 18, 11, 30, 0, tzinfo=UTC),
        "status": "scheduled",
        "feedback": None,
        "notes": "Buyer requested morning slot.",
        "created_at": now,
        "updated_at": now,
    }


def test_create_visit_success() -> None:
    """POST /api/visits creates a visit when the referenced buyer exists."""
    buyer_oid = ObjectId()
    visit_oid = ObjectId()

    buyers_col = MagicMock()
    buyers_col.find_one = AsyncMock(return_value={"_id": buyer_oid})

    visits_col = MagicMock()
    visits_col.insert_one = AsyncMock(
        return_value=MagicMock(inserted_id=visit_oid)
    )

    mock_db = _mock_db_with_collections(buyers_col, visits_col)

    payload = {
        "buyer_id": str(buyer_oid),
        "property_title": "Skyline Residency 402",
        "property_address": "12 MG Road, Bengaluru",
        "visit_date": "2026-12-18T11:30:00Z",
        "status": "scheduled",
        "notes": "Buyer requested morning slot.",
    }

    with _build_test_client(mock_db) as client:
        response = client.post("/api/visits", json=payload)

    assert response.status_code == 201
    data = response.json()
    assert data["id"] == str(visit_oid)
    assert data["buyer_id"] == str(buyer_oid)
    assert data["property_address"] == "12 MG Road, Bengaluru"
    assert data["status"] == "scheduled"
    buyers_col.find_one.assert_awaited_once()
    visits_col.insert_one.assert_awaited_once()


def test_create_visit_non_existent_buyer_returns_404() -> None:
    """POST /api/visits returns 404 when buyer_id does not exist."""
    buyers_col = MagicMock()
    buyers_col.find_one = AsyncMock(return_value=None)
    visits_col = MagicMock()
    mock_db = _mock_db_with_collections(buyers_col, visits_col)

    payload = {
        "buyer_id": str(ObjectId()),
        "property_title": "Skyline Residency 402",
        "property_address": "12 MG Road, Bengaluru",
        "visit_date": "2026-12-18T11:30:00Z",
    }

    with _build_test_client(mock_db) as client:
        response = client.post("/api/visits", json=payload)

    assert response.status_code == 404
    assert response.json()["detail"] == "Buyer not found."
    visits_col.insert_one.assert_not_called()


def test_create_visit_invalid_payload_returns_422() -> None:
    """POST /api/visits rejects invalid ObjectIds, dates, and missing fields."""
    mock_db = _mock_db_with_collections()

    with _build_test_client(mock_db) as client:
        bad_buyer = client.post(
            "/api/visits",
            json={
                "buyer_id": "not-an-oid",
                "property_title": "Villa 7",
                "property_address": "Whitefield",
                "visit_date": "2026-12-18T11:30:00Z",
            },
        )
        bad_date = client.post(
            "/api/visits",
            json={
                "buyer_id": str(ObjectId()),
                "property_title": "Villa 7",
                "property_address": "Whitefield",
                "visit_date": "2026-02-30",
            },
        )
        missing_address = client.post(
            "/api/visits",
            json={
                "buyer_id": str(ObjectId()),
                "property_title": "Villa 7",
                "visit_date": "2026-12-18T11:30:00Z",
            },
        )

    assert bad_buyer.status_code == 422
    assert bad_date.status_code == 422
    assert missing_address.status_code == 422


def test_list_visits_and_filter_validation() -> None:
    """GET /api/visits lists visits with filters and rejects invalid buyer_id."""
    buyer_oid = ObjectId()
    doc = _sample_visit_doc(buyer_oid=buyer_oid)

    mock_cursor = MagicMock()
    mock_cursor.sort.return_value = mock_cursor
    mock_cursor.to_list = AsyncMock(return_value=[doc])

    visits_col = MagicMock()
    visits_col.find.return_value = mock_cursor
    mock_db = _mock_db_with_collections(visits_col=visits_col)

    with _build_test_client(mock_db) as client:
        ok_resp = client.get(
            "/api/visits",
            params={"buyer_id": str(buyer_oid), "status": "scheduled"},
        )
        bad_resp = client.get("/api/visits", params={"buyer_id": "invalid-oid"})

    assert ok_resp.status_code == 200
    assert len(ok_resp.json()) == 1
    assert ok_resp.json()[0]["id"] == str(doc["_id"])
    visits_col.find.assert_called_once_with(
        {"buyer_id": buyer_oid, "status": "scheduled"}
    )

    assert bad_resp.status_code == 400
    assert bad_resp.json()["detail"] == "Invalid buyer ID format."


def test_get_visit_by_id_success_not_found_and_invalid() -> None:
    """GET /api/visits/{visit_id} handles 200, 404, and 400."""
    doc = _sample_visit_doc()
    visits_col = MagicMock()
    visits_col.find_one = AsyncMock(side_effect=[doc, None])
    mock_db = _mock_db_with_collections(visits_col=visits_col)

    with _build_test_client(mock_db) as client:
        ok_resp = client.get(f"/api/visits/{doc['_id']}")
        missing_resp = client.get(f"/api/visits/{ObjectId()}")
        invalid_resp = client.get("/api/visits/bad-visit-id")

    assert ok_resp.status_code == 200
    assert ok_resp.json()["id"] == str(doc["_id"])
    assert missing_resp.status_code == 404
    assert invalid_resp.status_code == 400


def test_list_buyer_visits_success_missing_buyer_and_invalid_id() -> None:
    """GET /api/buyers/{buyer_id}/visits checks buyer existence and returns visits."""
    buyer_oid = ObjectId()
    doc = _sample_visit_doc(buyer_oid=buyer_oid)

    buyers_col = MagicMock()
    buyers_col.find_one = AsyncMock(side_effect=[{"_id": buyer_oid}, None])

    mock_cursor = MagicMock()
    mock_cursor.sort.return_value = mock_cursor
    mock_cursor.to_list = AsyncMock(return_value=[doc])
    visits_col = MagicMock()
    visits_col.find.return_value = mock_cursor

    mock_db = _mock_db_with_collections(buyers_col, visits_col)

    with _build_test_client(mock_db) as client:
        ok_resp = client.get(f"/api/buyers/{buyer_oid}/visits")
        missing_resp = client.get(f"/api/buyers/{ObjectId()}/visits")
        invalid_resp = client.get("/api/buyers/invalid-id/visits")

    assert ok_resp.status_code == 200
    assert len(ok_resp.json()) == 1
    assert ok_resp.json()[0]["buyer_id"] == str(buyer_oid)

    assert missing_resp.status_code == 404
    assert missing_resp.json()["detail"] == "Buyer not found."
    assert invalid_resp.status_code == 400


def test_update_visit_success_not_found_and_invalid() -> None:
    """PATCH /api/visits/{visit_id} updates visit status/date and handles errors."""
    visit_oid = ObjectId()
    updated_doc = _sample_visit_doc(visit_oid=visit_oid)
    updated_doc["status"] = "completed"

    visits_col = MagicMock()
    visits_col.find_one_and_update = AsyncMock(side_effect=[updated_doc, None])
    mock_db = _mock_db_with_collections(visits_col=visits_col)

    with _build_test_client(mock_db) as client:
        ok_resp = client.patch(
            f"/api/visits/{visit_oid}",
            json={"status": "completed"},
        )
        missing_resp = client.patch(
            f"/api/visits/{ObjectId()}",
            json={"status": "cancelled"},
        )
        invalid_id_resp = client.patch(
            "/api/visits/bad-id",
            json={"status": "cancelled"},
        )
        invalid_date_resp = client.patch(
            f"/api/visits/{visit_oid}",
            json={"visit_date": "not-a-date"},
        )

    assert ok_resp.status_code == 200
    assert ok_resp.json()["status"] == "completed"
    assert missing_resp.status_code == 404
    assert invalid_id_resp.status_code == 400
    assert invalid_date_resp.status_code == 422

