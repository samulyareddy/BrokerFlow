"""Mocked API tests for Property Visit Feedback endpoints."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.main import create_app
from tests.auth_helpers import bypass_auth
from app.models.collections import (
    PROPERTY_VISITS_COLLECTION,
    VISIT_FEEDBACK_COLLECTION,
)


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
    visits_col: MagicMock | None = None,
    feedback_col: MagicMock | None = None,
) -> MagicMock:
    visits = visits_col or MagicMock()
    feedback = feedback_col or MagicMock()
    db = MagicMock()

    def _get_collection(name: str) -> MagicMock:
        if name == PROPERTY_VISITS_COLLECTION:
            return visits
        if name == VISIT_FEEDBACK_COLLECTION:
            return feedback
        return MagicMock()

    db.__getitem__.side_effect = _get_collection
    return db


def test_submit_visit_feedback_valid_and_duplicate_upsert() -> None:
    """POST /api/visits/{visit_id}/feedback creates on first submit and updates on second."""
    visit_oid = ObjectId()
    buyer_oid = ObjectId()
    feedback_oid = ObjectId()
    now = datetime(2026, 12, 9, 10, 30, 0, tzinfo=UTC)

    visits_col = MagicMock()
    visits_col.find_one = AsyncMock(
        return_value={"_id": visit_oid, "buyer_id": buyer_oid}
    )
    visits_col.update_one = AsyncMock()

    first_doc = {
        "_id": feedback_oid,
        "visit_id": visit_oid,
        "buyer_id": buyer_oid,
        "property_feedback": "Bright living room and modern kitchen.",
        "location_feedback": "Walking distance to metro.",
        "budget_feedback": "Matches budget well.",
        "created_at": now,
        "updated_at": now,
    }
    second_doc = {
        **first_doc,
        "budget_feedback": "Buyer wants a 5% discount.",
    }

    feedback_col = MagicMock()
    feedback_col.find_one_and_update = AsyncMock(
        side_effect=[first_doc, second_doc]
    )

    mock_db = _mock_db_with_collections(visits_col, feedback_col)

    with _build_test_client(mock_db) as client:
        first_resp = client.post(
            f"/api/visits/{visit_oid}/feedback",
            json={
                "property_feedback": "Bright living room and modern kitchen.",
                "location_feedback": "Walking distance to metro.",
                "budget_feedback": "Matches budget well.",
            },
        )
        second_resp = client.post(
            f"/api/visits/{visit_oid}/feedback",
            json={
                "property_feedback": "Bright living room and modern kitchen.",
                "location_feedback": "Walking distance to metro.",
                "budget_feedback": "Buyer wants a 5% discount.",
            },
        )

    assert first_resp.status_code == 200
    assert first_resp.json()["id"] == str(feedback_oid)
    assert first_resp.json()["visit_id"] == str(visit_oid)
    assert first_resp.json()["buyer_id"] == str(buyer_oid)

    assert second_resp.status_code == 200
    assert second_resp.json()["id"] == str(feedback_oid)
    assert second_resp.json()["budget_feedback"] == "Buyer wants a 5% discount."
    assert feedback_col.find_one_and_update.await_count == 2
    assert visits_col.update_one.await_count == 2


def test_get_visit_feedback_success_and_missing_feedback() -> None:
    """GET /api/visits/{visit_id}/feedback returns feedback or 404 when absent."""
    visit_oid = ObjectId()
    buyer_oid = ObjectId()
    feedback_oid = ObjectId()
    now = datetime(2026, 12, 9, 10, 30, 0, tzinfo=UTC)

    visits_col = MagicMock()
    visits_col.find_one = AsyncMock(
        return_value={"_id": visit_oid, "buyer_id": buyer_oid}
    )

    feedback_doc = {
        "_id": feedback_oid,
        "visit_id": visit_oid,
        "buyer_id": buyer_oid,
        "property_feedback": "Good layout.",
        "location_feedback": "Quiet street.",
        "budget_feedback": "Within target range.",
        "created_at": now,
        "updated_at": now,
    }
    feedback_col = MagicMock()
    feedback_col.find_one = AsyncMock(side_effect=[feedback_doc, None])

    mock_db = _mock_db_with_collections(visits_col, feedback_col)

    with _build_test_client(mock_db) as client:
        ok_resp = client.get(f"/api/visits/{visit_oid}/feedback")
        missing_resp = client.get(f"/api/visits/{visit_oid}/feedback")

    assert ok_resp.status_code == 200
    assert ok_resp.json()["property_feedback"] == "Good layout."
    assert missing_resp.status_code == 404
    assert missing_resp.json()["detail"] == "Feedback not found for this visit."


def test_feedback_validation_missing_empty_and_extra_fields() -> None:
    """Reject missing, empty/whitespace, and extra fields with HTTP 422."""
    visit_oid = ObjectId()
    mock_db = _mock_db_with_collections()

    with _build_test_client(mock_db) as client:
        missing_field = client.post(
            f"/api/visits/{visit_oid}/feedback",
            json={
                "property_feedback": "Good",
                "location_feedback": "Great",
            },
        )
        empty_field = client.post(
            f"/api/visits/{visit_oid}/feedback",
            json={
                "property_feedback": "   ",
                "location_feedback": "Great",
                "budget_feedback": "Okay",
            },
        )
        extra_field = client.post(
            f"/api/visits/{visit_oid}/feedback",
            json={
                "property_feedback": "Good",
                "location_feedback": "Great",
                "budget_feedback": "Okay",
                "rating": 5,
            },
        )

    assert missing_field.status_code == 422
    assert empty_field.status_code == 422
    assert extra_field.status_code == 422


def test_feedback_unknown_and_invalid_visit_ids() -> None:
    """Return 404 for unknown visits and 400 for invalid visit IDs."""
    visits_col = MagicMock()
    visits_col.find_one = AsyncMock(return_value=None)
    mock_db = _mock_db_with_collections(visits_col=visits_col)

    valid_payload = {
        "property_feedback": "Good",
        "location_feedback": "Great",
        "budget_feedback": "Fair",
    }

    with _build_test_client(mock_db) as client:
        post_unknown = client.post(
            f"/api/visits/{ObjectId()}/feedback", json=valid_payload
        )
        get_unknown = client.get(f"/api/visits/{ObjectId()}/feedback")
        post_invalid = client.post(
            "/api/visits/bad-visit-id/feedback", json=valid_payload
        )
        get_invalid = client.get("/api/visits/bad-visit-id/feedback")

    assert post_unknown.status_code == 404
    assert post_unknown.json()["detail"] == "Property visit not found."
    assert get_unknown.status_code == 404
    assert post_invalid.status_code == 400
    assert get_invalid.status_code == 400

