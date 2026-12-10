"""Mocked API tests for the Buyer Activity Timeline endpoint."""

from datetime import UTC, datetime, timedelta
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


def _mock_db(
    buyer_doc: dict | None,
    visits: list[dict] | None = None,
    feedbacks: list[dict] | None = None,
    follow_ups: list[dict] | None = None,
) -> MagicMock:
    buyers_col = MagicMock()
    buyers_col.find_one = AsyncMock(return_value=buyer_doc)

    def _cursor(items: list[dict]) -> MagicMock:
        cursor = MagicMock()
        cursor.to_list = AsyncMock(return_value=items)
        return cursor

    visits_col = MagicMock()
    visits_col.find.return_value = _cursor(visits or [])

    feedback_col = MagicMock()
    feedback_col.find.return_value = _cursor(feedbacks or [])

    follow_ups_col = MagicMock()
    follow_ups_col.find.return_value = _cursor(follow_ups or [])

    db = MagicMock()

    def _get_col(name: str) -> MagicMock:
        if name == BUYERS_COLLECTION:
            return buyers_col
        if name == PROPERTY_VISITS_COLLECTION:
            return visits_col
        if name == VISIT_FEEDBACK_COLLECTION:
            return feedback_col
        if name == FOLLOW_UPS_COLLECTION:
            return follow_ups_col
        return MagicMock()

    db.__getitem__.side_effect = _get_col
    return db


def test_buyer_timeline_chronological_all_activities() -> None:
    """GET /api/buyers/{buyer_id}/timeline returns all verified events in order."""
    base_time = datetime(2026, 12, 1, 9, 0, 0, tzinfo=UTC)
    buyer_oid = ObjectId()
    visit_oid = ObjectId()
    feedback_oid = ObjectId()
    follow_up_oid = ObjectId()

    buyer_doc = {
        "_id": buyer_oid,
        "name": "Aarav Sharma",
        "status": "Negotiation",
        "created_at": base_time,
        "stage_history": [
            {
                "to_stage": "Negotiation",
                "changed_at": base_time + timedelta(days=2),
            }
        ],
    }
    visit_doc = {
        "_id": visit_oid,
        "buyer_id": buyer_oid,
        "property_title": "Skyline Residency 402",
        "property_address": "12 MG Road, Bengaluru",
        "visit_date": base_time + timedelta(days=1, hours=2),
        "status": "completed",
        "created_at": base_time + timedelta(hours=3),
        "updated_at": base_time + timedelta(days=1, hours=3),
    }
    feedback_doc = {
        "_id": feedback_oid,
        "visit_id": visit_oid,
        "buyer_id": buyer_oid,
        "property_feedback": "Spacious rooms.",
        "location_feedback": "Near metro.",
        "budget_feedback": "Within budget.",
        "created_at": base_time + timedelta(days=1, hours=4),
        "updated_at": base_time + timedelta(days=1, hours=4),
    }
    follow_up_doc = {
        "_id": follow_up_oid,
        "buyer_id": buyer_oid,
        "visit_id": visit_oid,
        "purpose": "Send revised price sheet",
        "status": "Completed",
        "due_date": base_time + timedelta(days=3),
        "created_at": base_time + timedelta(days=1, hours=5),
        "updated_at": base_time + timedelta(days=3, hours=1),
    }

    mock_db = _mock_db(
        buyer_doc,
        visits=[visit_doc],
        feedbacks=[feedback_doc],
        follow_ups=[follow_up_doc],
    )

    with _build_test_client(mock_db) as client:
        response = client.get(f"/api/buyers/{buyer_oid}/timeline")

    assert response.status_code == 200
    events = response.json()
    assert [e["event_type"] for e in events] == [
        "buyer_created",
        "visit_scheduled",
        "visit_completed",
        "feedback_submitted",
        "follow_up_created",
        "stage_changed",
        "follow_up_completed",
    ]
    feedback_event = next(
        e for e in events if e["event_type"] == "feedback_submitted"
    )
    assert feedback_event["metadata"]["property_feedback"] == "Spacious rooms."
    assert feedback_event["metadata"]["location_feedback"] == "Near metro."
    assert feedback_event["metadata"]["budget_feedback"] == "Within budget."


def test_buyer_timeline_new_buyer_no_invented_events() -> None:
    """New buyer without stage_history, visits, or follow-ups only shows buyer_created."""
    buyer_oid = ObjectId()
    buyer_doc = {
        "_id": buyer_oid,
        "name": "Priya Nair",
        "status": "New Lead",
        "created_at": datetime(2026, 12, 9, 10, 0, 0, tzinfo=UTC),
    }
    mock_db = _mock_db(buyer_doc)

    with _build_test_client(mock_db) as client:
        response = client.get(f"/api/buyers/{buyer_oid}/timeline")

    assert response.status_code == 200
    events = response.json()
    assert len(events) == 1
    assert events[0]["event_type"] == "buyer_created"


def test_buyer_timeline_unknown_and_invalid_id() -> None:
    """Return 404 for unknown buyer and 400 for invalid ObjectId."""
    mock_db = _mock_db(None)

    with _build_test_client(mock_db) as client:
        missing_resp = client.get(f"/api/buyers/{ObjectId()}/timeline")
        invalid_resp = client.get("/api/buyers/not-an-oid/timeline")

    assert missing_resp.status_code == 404
    assert invalid_resp.status_code == 400

