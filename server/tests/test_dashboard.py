"""Dashboard analytics endpoint coverage using MongoDB-shaped records."""

from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.main import create_app
from tests.auth_helpers import bypass_auth


def _cursor(rows):
    cursor = MagicMock()
    cursor.sort.return_value = cursor
    cursor.limit.return_value = cursor
    cursor.to_list = AsyncMock(return_value=rows)
    return cursor


def test_dashboard_analytics_uses_current_database_records() -> None:
    now = datetime.now(UTC)
    buyer_id = ObjectId()
    follow_up_id = ObjectId()
    visit_id = ObjectId()

    buyers = MagicMock()
    buyers.aggregate = AsyncMock(return_value=_cursor([
        {"_id": "New Lead", "count": 2}, {"_id": "Closed", "count": 1}
    ]))
    buyers.find.return_value = _cursor([{"_id": buyer_id, "name": "Aarav Sharma"}])

    visits = MagicMock()
    visits.aggregate = AsyncMock(return_value=_cursor([
        {"_id": "scheduled", "count": 1}, {"_id": "completed", "count": 3}
    ]))
    visits.find.return_value = _cursor([{
        "_id": visit_id, "buyer_id": buyer_id, "property_title": "Lakeview 3BHK",
        "status": "completed", "visit_date": now, "updated_at": now,
    }])

    follow_ups = MagicMock()
    follow_ups.aggregate = AsyncMock(return_value=_cursor([{"_id": "Pending", "count": 2}]))
    follow_ups.find.return_value = _cursor([{
        "_id": follow_up_id, "buyer_id": buyer_id, "due_date": now + timedelta(days=1),
        "purpose": "Confirm offer", "status": "Pending",
    }])

    db = MagicMock()
    db.__getitem__.side_effect = {"buyers": buyers, "property_visits": visits, "follow_ups": follow_ups}.__getitem__
    settings = Settings(mongodb_uri=None, database_name="brokerflow_test")
    get_settings.cache_clear()
    from unittest.mock import patch
    with patch("app.core.database.get_settings", return_value=settings):
        app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    bypass_auth(app)

    with TestClient(app) as client:
        response = client.get("/api/dashboard/analytics")

    assert response.status_code == 200
    result = response.json()
    assert result["metrics"] == {
        "total_buyers": 3, "new_leads": 2, "visits_scheduled": 1,
        "visits_completed": 3, "pending_follow_ups": 2, "closed_deals": 1,
    }
    assert result["upcoming_follow_ups"][0]["buyer_name"] == "Aarav Sharma"
    assert result["recent_activities"][0]["property_title"] == "Lakeview 3BHK"
    assert result["pipeline"][0] == {"stage": "New Lead", "count": 2}
