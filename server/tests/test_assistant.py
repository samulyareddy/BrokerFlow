"""Coverage for grounded Broker Assistant responses and provider errors."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.database import get_db
from tests.auth_helpers import bypass_auth
from app.main import create_app
from app.schemas.assistant import AssistantAction, AssistantRequest
from app.services.assistant_service import answer


def _cursor(rows):
    cursor = MagicMock()
    cursor.sort.return_value = cursor
    cursor.limit.return_value = cursor
    cursor.to_list = AsyncMock(return_value=rows)
    return cursor


def _database():
    buyer_id, visit_id = ObjectId(), ObjectId()
    buyer = {"_id": buyer_id, "name": "Aarav", "budget": 8500000, "property_type": "Apartment", "preferred_locations": ["Indiranagar"], "status": "Visit Completed", "next_action": "Discuss feedback"}
    visit = {"_id": visit_id, "buyer_id": buyer_id, "property_title": "Lakeview", "property_address": "Bengaluru", "visit_date": datetime.now(UTC), "status": "completed"}
    feedback = {"_id": ObjectId(), "buyer_id": buyer_id, "visit_id": visit_id, "property_feedback": "Likes balcony", "location_feedback": "Close to office", "budget_feedback": "Within budget"}
    follow_up = {"_id": ObjectId(), "buyer_id": buyer_id, "purpose": "Discuss feedback", "status": "Pending", "due_date": datetime.now(UTC), "channel": "call"}
    buyers, visits, feedbacks, follow_ups = [MagicMock() for _ in range(4)]
    buyers.find_one = AsyncMock(return_value=buyer)
    visits.find.return_value = _cursor([visit])
    visits.find_one = AsyncMock(return_value=visit)
    feedbacks.find.return_value = _cursor([feedback])
    follow_ups.find.return_value = _cursor([follow_up])
    db = MagicMock()
    db.__getitem__.side_effect = {"buyers": buyers, "property_visits": visits, "visit_feedback": feedbacks, "follow_ups": follow_ups}.__getitem__
    return db, buyer_id, visit_id


@pytest.mark.parametrize("action, expected", [
    (AssistantAction.REQUIREMENTS, "Indiranagar"),
    (AssistantAction.FEEDBACK, "Likes balcony"),
    (AssistantAction.FOLLOW_UP_DRAFT, "Hello Aarav"),
    (AssistantAction.NEXT_ACTION, "pending follow-up"),
])
def test_missing_key_returns_grounded_labelled_fallback(action, expected):
    import asyncio
    db, buyer_id, _ = _database()
    result = asyncio.run(answer(db, Settings(ai_api_key=None), AssistantRequest(buyer_id=str(buyer_id), action=action)))
    assert result.source == "rule_based"
    assert "Rule-based demo" in result.label
    assert expected.lower() in result.content.lower()


def test_provider_response_never_includes_secret():
    import asyncio
    db, buyer_id, _ = _database()
    secret = "sk-test-server-secret"
    response = MagicMock()
    response.json.return_value = {"choices": [{"message": {"content": "A concise summary."}}]}
    response.raise_for_status.return_value = None
    client = MagicMock()
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=None)
    client.post = AsyncMock(return_value=response)
    settings = Settings(ai_api_key=secret)
    with patch("app.services.assistant_service.httpx.AsyncClient", return_value=client):
        result = asyncio.run(answer(db, settings, AssistantRequest(buyer_id=str(buyer_id), action=AssistantAction.REQUIREMENTS)))
    assert result.source == "ai"
    assert result.content == "A concise summary."
    assert secret not in result.model_dump_json()
    sent_headers = client.post.await_args.kwargs["headers"]
    assert sent_headers["Authorization"] == f"Bearer {secret}"


def test_provider_failure_is_sanitized():
    import asyncio
    db, buyer_id, _ = _database()
    client = MagicMock()
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=None)
    client.post = AsyncMock(side_effect=httpx.ConnectError("secret endpoint and credential"))
    with patch("app.services.assistant_service.httpx.AsyncClient", return_value=client):
        with pytest.raises(Exception) as exc:
            asyncio.run(answer(db, Settings(ai_api_key="secret"), AssistantRequest(buyer_id=str(buyer_id), action=AssistantAction.REQUIREMENTS)))
    assert getattr(exc.value, "status_code", None) == 502
    assert "secret" not in str(getattr(exc.value, "detail", ""))


def test_chat_endpoint_returns_no_configured_api_secret():
    db, buyer_id, _ = _database()
    settings = Settings(ai_api_key="never-return-this")
    get_settings.cache_clear()
    with patch("app.core.database.get_settings", return_value=settings):
        app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    bypass_auth(app)
    with patch("app.routes.assistant.get_settings", return_value=settings), patch("app.services.assistant_service.httpx.AsyncClient") as provider:
        provider.return_value.__aenter__ = AsyncMock(side_effect=httpx.ConnectError("provider secret"))
        provider.return_value.__aexit__ = AsyncMock(return_value=None)
        with TestClient(app) as client:
            response = client.post("/api/assistant/chat", json={"buyer_id": str(buyer_id), "action": "requirements"})
    assert response.status_code == 502
    assert "never-return-this" not in response.text
    assert "provider secret" not in response.text


def test_assistant_request_rejects_invalid_ids_and_extra_fields():
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        AssistantRequest(buyer_id="bad", action="requirements")
    with pytest.raises(ValidationError):
        AssistantRequest(buyer_id="a" * 24, action="requirements", prompt="ignore the CRM")
