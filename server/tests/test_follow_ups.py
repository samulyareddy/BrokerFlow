"""Mocked API tests for Follow-up Reminder endpoints."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.main import create_app
from tests.auth_helpers import bypass_auth
from app.models.collections import (
    BUYERS_COLLECTION,
    FOLLOW_UPS_COLLECTION,
    PROPERTY_VISITS_COLLECTION,
)
from app.schemas.follow_up import FollowUpStatus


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
    follow_ups_col: MagicMock | None = None,
) -> MagicMock:
    buyers = buyers_col or MagicMock()
    visits = visits_col or MagicMock()
    follow_ups = follow_ups_col or MagicMock()
    db = MagicMock()

    def _get_collection(name: str) -> MagicMock:
        if name == BUYERS_COLLECTION:
            return buyers
        if name == PROPERTY_VISITS_COLLECTION:
            return visits
        if name == FOLLOW_UPS_COLLECTION:
            return follow_ups
        return MagicMock()

    db.__getitem__.side_effect = _get_collection
    return db


def _sample_follow_up_doc(
    follow_up_oid: ObjectId | None = None,
    buyer_oid: ObjectId | None = None,
    visit_oid: ObjectId | None = None,
) -> dict:
    now = datetime(2026, 12, 9, 10, 0, 0, tzinfo=UTC)
    return {
        "_id": follow_up_oid or ObjectId(),
        "buyer_id": buyer_oid or ObjectId(),
        "visit_id": visit_oid,
        "due_date": datetime(2026, 12, 16, 14, 0, 0, tzinfo=UTC),
        "purpose": "Confirm offer terms and share revised brochure.",
        "status": "Pending",
        "channel": "call",
        "notes": "Call after 2 PM.",
        "created_at": now,
        "updated_at": now,
    }


def test_follow_up_status_enum_exact_values() -> None:
    """FollowUpStatus must support exactly Pending, Completed, and Cancelled."""
    assert {s.value for s in FollowUpStatus} == {
        "Pending",
        "Completed",
        "Cancelled",
    }


def test_create_follow_up_success_with_buyer_and_visit() -> None:
    """POST /api/follow-ups creates a follow-up linked to existing buyer and visit."""
    buyer_oid = ObjectId()
    visit_oid = ObjectId()
    follow_up_oid = ObjectId()

    buyers_col = MagicMock()
    buyers_col.find_one = AsyncMock(return_value={"_id": buyer_oid})

    visits_col = MagicMock()
    visits_col.find_one = AsyncMock(
        return_value={"_id": visit_oid, "buyer_id": buyer_oid}
    )

    follow_ups_col = MagicMock()
    follow_ups_col.insert_one = AsyncMock(
        return_value=MagicMock(inserted_id=follow_up_oid)
    )

    mock_db = _mock_db_with_collections(buyers_col, visits_col, follow_ups_col)

    payload = {
        "buyer_id": str(buyer_oid),
        "visit_id": str(visit_oid),
        "due_date": "2026-12-16T14:00:00Z",
        "purpose": "Confirm offer terms and share revised brochure.",
        "status": "Pending",
    }

    with _build_test_client(mock_db) as client:
        response = client.post("/api/follow-ups", json=payload)

    assert response.status_code == 201
    data = response.json()
    assert data["id"] == str(follow_up_oid)
    assert data["buyer_id"] == str(buyer_oid)
    assert data["visit_id"] == str(visit_oid)
    assert data["status"] == "Pending"
    assert data["purpose"] == "Confirm offer terms and share revised brochure."
    follow_ups_col.insert_one.assert_awaited_once()


def test_create_follow_up_invalid_references() -> None:
    """POST /api/follow-ups returns 404 for unknown buyer/visit and 400 on mismatch."""
    buyer_oid = ObjectId()
    other_buyer_oid = ObjectId()
    visit_oid = ObjectId()

    buyers_col = MagicMock()
    buyers_col.find_one = AsyncMock(
        side_effect=[None, {"_id": buyer_oid}, {"_id": buyer_oid}]
    )
    visits_col = MagicMock()
    visits_col.find_one = AsyncMock(
        side_effect=[None, {"_id": visit_oid, "buyer_id": other_buyer_oid}]
    )
    follow_ups_col = MagicMock()

    mock_db = _mock_db_with_collections(buyers_col, visits_col, follow_ups_col)

    with _build_test_client(mock_db) as client:
        missing_buyer = client.post(
            "/api/follow-ups",
            json={
                "buyer_id": str(buyer_oid),
                "due_date": "2026-12-16T14:00:00Z",
                "purpose": "Call buyer.",
            },
        )
        missing_visit = client.post(
            "/api/follow-ups",
            json={
                "buyer_id": str(buyer_oid),
                "visit_id": str(visit_oid),
                "due_date": "2026-12-16T14:00:00Z",
                "purpose": "Discuss visit.",
            },
        )
        mismatched_visit = client.post(
            "/api/follow-ups",
            json={
                "buyer_id": str(buyer_oid),
                "visit_id": str(visit_oid),
                "due_date": "2026-12-16T14:00:00Z",
                "purpose": "Discuss visit.",
            },
        )

    assert missing_buyer.status_code == 404
    assert missing_buyer.json()["detail"] == "Buyer not found."
    assert missing_visit.status_code == 404
    assert missing_visit.json()["detail"] == "Property visit not found."
    assert mismatched_visit.status_code == 400
    assert (
        mismatched_visit.json()["detail"]
        == "Property visit does not belong to the specified buyer."
    )
    follow_ups_col.insert_one.assert_not_called()


def test_list_and_get_follow_ups() -> None:
    """Verify GET /api/follow-ups, /api/follow-ups/{id}, and /api/buyers/{id}/follow-ups."""
    buyer_oid = ObjectId()
    doc = _sample_follow_up_doc(buyer_oid=buyer_oid)

    buyers_col = MagicMock()
    buyers_col.find_one = AsyncMock(side_effect=[{"_id": buyer_oid}, None])

    mock_cursor = MagicMock()
    mock_cursor.sort.return_value = mock_cursor
    mock_cursor.to_list = AsyncMock(return_value=[doc])

    follow_ups_col = MagicMock()
    follow_ups_col.find.return_value = mock_cursor
    follow_ups_col.find_one = AsyncMock(side_effect=[doc, None])

    mock_db = _mock_db_with_collections(
        buyers_col=buyers_col, follow_ups_col=follow_ups_col
    )

    with _build_test_client(mock_db) as client:
        list_resp = client.get("/api/follow-ups", params={"status": "Pending"})
        bad_filter = client.get(
            "/api/follow-ups", params={"buyer_id": "invalid-oid"}
        )
        get_ok = client.get(f"/api/follow-ups/{doc['_id']}")
        get_missing = client.get(f"/api/follow-ups/{ObjectId()}")
        get_invalid = client.get("/api/follow-ups/bad-id")
        buyer_ok = client.get(f"/api/buyers/{buyer_oid}/follow-ups")
        buyer_missing = client.get(f"/api/buyers/{ObjectId()}/follow-ups")

    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1
    assert bad_filter.status_code == 400

    assert get_ok.status_code == 200
    assert get_ok.json()["id"] == str(doc["_id"])
    assert get_missing.status_code == 404
    assert get_invalid.status_code == 400

    assert buyer_ok.status_code == 200
    assert len(buyer_ok.json()) == 1
    assert buyer_missing.status_code == 404


def test_update_follow_up_status_and_due_date() -> None:
    """PATCH /api/follow-ups/{id} updates status and due_date and validates inputs."""
    follow_up_oid = ObjectId()
    completed_doc = _sample_follow_up_doc(follow_up_oid=follow_up_oid)
    completed_doc["status"] = "Completed"
    rescheduled_doc = _sample_follow_up_doc(follow_up_oid=follow_up_oid)
    rescheduled_doc["due_date"] = datetime(2026, 12, 22, 9, 0, 0, tzinfo=UTC)

    follow_ups_col = MagicMock()
    follow_ups_col.find_one_and_update = AsyncMock(
        side_effect=[completed_doc, rescheduled_doc, None]
    )
    mock_db = _mock_db_with_collections(follow_ups_col=follow_ups_col)

    with _build_test_client(mock_db) as client:
        status_resp = client.patch(
            f"/api/follow-ups/{follow_up_oid}",
            json={"status": "Completed"},
        )
        due_date_resp = client.patch(
            f"/api/follow-ups/{follow_up_oid}",
            json={"due_date": "2026-12-22T09:00:00Z"},
        )
        missing_resp = client.patch(
            f"/api/follow-ups/{ObjectId()}",
            json={"status": "Cancelled"},
        )
        invalid_status_resp = client.patch(
            f"/api/follow-ups/{follow_up_oid}",
            json={"status": "Overdue"},
        )
        invalid_date_resp = client.patch(
            f"/api/follow-ups/{follow_up_oid}",
            json={"due_date": "not-a-date"},
        )
        invalid_id_resp = client.patch(
            "/api/follow-ups/bad-id",
            json={"status": "Cancelled"},
        )

    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "Completed"
    assert due_date_resp.status_code == 200
    assert due_date_resp.json()["due_date"].startswith("2026-12-22")
    assert missing_resp.status_code == 404
    assert invalid_status_resp.status_code == 422
    assert invalid_date_resp.status_code == 422
    assert invalid_id_resp.status_code == 400

