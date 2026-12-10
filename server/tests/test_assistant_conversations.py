"""API contract tests for saved Broker Assistant conversations."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

from bson import ObjectId
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.database import get_db
from app.main import create_app
from tests.auth_helpers import bypass_auth
from app.models.collections import ASSISTANT_CONVERSATIONS_COLLECTION, BUYERS_COLLECTION


def _cursor(rows):
    cursor = MagicMock()
    cursor.sort.return_value = cursor
    cursor.limit.return_value = cursor
    cursor.to_list = AsyncMock(return_value=rows)
    return cursor


def test_create_and_list_saved_assistant_conversation():
    buyer_id = ObjectId()
    conversation_id = ObjectId()
    now = datetime.now(UTC)
    buyer_collection = MagicMock()
    buyer_collection.find_one = AsyncMock(return_value={"_id": buyer_id})
    conversation_collection = MagicMock()
    conversation_collection.insert_one = AsyncMock(return_value=MagicMock(inserted_id=conversation_id))
    conversation_doc = {
        "_id": conversation_id,
        "buyer_id": buyer_id,
        "visit_id": None,
        "title": "Summarize requirements · Aarav",
        "messages": [
            {"role": "user", "content": "Summarize requirements · Aarav", "label": None},
            {"role": "assistant", "content": "Budget and location recorded.", "label": "AI generated"},
        ],
        "created_at": now,
        "updated_at": now,
    }
    conversation_collection.find.return_value = _cursor([conversation_doc])
    updated_doc = {
        **conversation_doc,
        "messages": [
            *conversation_doc["messages"],
            {"role": "user", "content": "Draft a follow-up · Aarav", "label": None},
        ],
        "title": "Summarize requirements · Aarav",
    }
    conversation_collection.find_one_and_update = AsyncMock(return_value=updated_doc)
    db = MagicMock()
    db.__getitem__.side_effect = {
        BUYERS_COLLECTION: buyer_collection,
        ASSISTANT_CONVERSATIONS_COLLECTION: conversation_collection,
    }.__getitem__

    settings = Settings(mongodb_uri=None, database_name="brokerflow_test")
    with patch("app.core.database.get_settings", return_value=settings):
      with patch("app.main.get_settings", return_value=settings):
        app = create_app()
      app.dependency_overrides[get_db] = lambda: db
      bypass_auth(app)

      with TestClient(app) as client:
        created = client.post("/api/assistant/conversations", json={
            "buyer_id": str(buyer_id), "messages": conversation_doc["messages"],
        })
        listed = client.get("/api/assistant/conversations", params={"buyer_id": str(buyer_id)})
        updated = client.put(
            f"/api/assistant/conversations/{conversation_id}",
            params={"buyer_id": str(buyer_id)},
            json={"buyer_id": str(buyer_id), "messages": updated_doc["messages"]},
        )

    assert created.status_code == 201
    assert created.json()["id"] == str(conversation_id)
    assert created.json()["buyer_id"] == str(buyer_id)
    assert created.json()["title"] == "Summarize requirements · Aarav"
    assert len(created.json()["messages"]) == 2
    assert listed.status_code == 200
    assert listed.json()[0]["messages"][1]["content"] == "Budget and location recorded."
    assert updated.status_code == 200
    assert len(updated.json()["messages"]) == 3
    conversation_collection.insert_one.assert_awaited_once()


def test_saved_assistant_conversation_rejects_invalid_message_role():
    settings = Settings(mongodb_uri=None, database_name="brokerflow_test")
    with patch("app.core.database.get_settings", return_value=settings):
      with patch("app.main.get_settings", return_value=settings):
        app = create_app()
      app.dependency_overrides[get_db] = lambda: MagicMock()
      bypass_auth(app)
      with TestClient(app) as client:
        response = client.post("/api/assistant/conversations", json={
            "buyer_id": str(ObjectId()),
            "messages": [{"role": "system", "content": "should not be saved"}],
        })
    assert response.status_code == 422
