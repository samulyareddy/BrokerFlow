"""Server-only AI and grounded rule-based Broker Assistant responses."""

import json
import logging
from typing import Any

import httpx
from bson import ObjectId
from fastapi import HTTPException, status
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import Settings
from app.models.collections import (
    BUYERS_COLLECTION,
    FOLLOW_UPS_COLLECTION,
    PROPERTY_VISITS_COLLECTION,
    VISIT_FEEDBACK_COLLECTION,
)
from app.schemas.assistant import AssistantAction, AssistantRequest, AssistantResponse

logger = logging.getLogger(__name__)


async def _context(db: AsyncDatabase, request: AssistantRequest) -> dict[str, Any]:
    buyer_id = ObjectId(request.buyer_id)
    buyer = await db[BUYERS_COLLECTION].find_one({"_id": buyer_id})
    if buyer is None:
        raise HTTPException(status_code=404, detail="Buyer not found.")

    visits = await db[PROPERTY_VISITS_COLLECTION].find({"buyer_id": buyer_id}).sort("visit_date", -1).limit(20).to_list(length=20)
    if request.visit_id:
        visit = await db[PROPERTY_VISITS_COLLECTION].find_one({"_id": ObjectId(request.visit_id), "buyer_id": buyer_id})
        if visit is None:
            raise HTTPException(status_code=404, detail="Visit not found for this buyer.")
        visits = [visit]
    visit_ids = [doc["_id"] for doc in visits]
    feedback = await db[VISIT_FEEDBACK_COLLECTION].find({"buyer_id": buyer_id, "visit_id": {"$in": visit_ids}}).to_list(length=20) if visit_ids else []
    follow_ups = await db[FOLLOW_UPS_COLLECTION].find({"buyer_id": buyer_id, "status": "Pending"}).sort("due_date", 1).limit(20).to_list(length=20)

    def visit_data(doc: dict[str, Any]) -> dict[str, Any]:
        fb = next((item for item in feedback if item.get("visit_id") == doc["_id"]), {})
        return {
            "property_title": doc.get("property_title"),
            "property_address": doc.get("property_address"),
            "visit_date": doc.get("visit_date"),
            "status": doc.get("status"),
            "property_feedback": fb.get("property_feedback"),
            "location_feedback": fb.get("location_feedback"),
            "budget_feedback": fb.get("budget_feedback"),
        }

    return {
        "buyer": {key: buyer.get(key) for key in (
            "name", "budget", "preferred_locations", "property_type", "status", "next_action", "notes"
        )},
        "visits": [visit_data(doc) for doc in visits],
        "pending_follow_ups": [{key: doc.get(key) for key in ("purpose", "due_date", "channel")} for doc in follow_ups],
    }


def _fallback(action: AssistantAction, context: dict[str, Any]) -> str:
    buyer = context["buyer"]
    name = buyer.get("name", "Buyer")
    visits = context["visits"]
    pending = context["pending_follow_ups"]
    if action == AssistantAction.REQUIREMENTS:
        locations = ", ".join(buyer.get("preferred_locations") or []) or "No preferred locations recorded"
        facts = [f"Buyer: {name}", f"Budget: {buyer.get('budget') if buyer.get('budget') is not None else 'Not recorded'}", f"Property type: {buyer.get('property_type') or 'Not recorded'}", f"Preferred locations: {locations}"]
        if buyer.get("next_action"): facts.append(f"Recorded next action: {buyer['next_action']}")
        return "\n".join(facts)
    if action == AssistantAction.FEEDBACK:
        rows = []
        for visit in visits:
            rows.append(f"{visit.get('property_title') or 'Property visit'} — Property: {visit.get('property_feedback') or 'No feedback recorded'}; Location: {visit.get('location_feedback') or 'No feedback recorded'}; Budget: {visit.get('budget_feedback') or 'No feedback recorded'}.")
        return "\n".join(rows) if rows else "No visit feedback is recorded for this buyer."
    if action == AssistantAction.FOLLOW_UP_DRAFT:
        visit = visits[0] if visits else {}
        purpose = pending[0].get("purpose") if pending else buyer.get("next_action")
        detail = f" regarding {visit['property_title']}" if visit.get("property_title") else ""
        focus = f"about {purpose}" if purpose else "to see how your property search is progressing"
        return f"Hello {name}, I hope you’re doing well. I’m following up {focus}{detail}. Please let me know a convenient time to discuss any questions or next steps. Thank you."
    stage = buyer.get("status", "Unknown")
    if pending:
        return f"Current stage: {stage}. There {('is' if len(pending) == 1 else 'are')} {len(pending)} pending follow-up(s). Next recorded purpose: {pending[0].get('purpose') or 'Not specified'}. Suggested next action: complete or update the due follow-up and record the outcome."
    stage_actions = {
        "New Lead": "Contact the buyer to confirm their requirements.",
        "Contacted": "Arrange a suitable property visit or record the buyer's next preference.",
        "Visit Scheduled": "Confirm the scheduled visit details.",
        "Visit Completed": "Review the visit feedback and agree on the buyer's next step.",
        "Negotiation": "Follow up on the outstanding negotiation points.",
        "Closed": "No sales follow-up is suggested for a closed deal.",
        "Lost": "Review the recorded outcome before taking further action.",
    }
    return f"Current stage: {stage}. Suggested next action: {stage_actions.get(stage, 'Review the buyer record and set a next action.')}"


def _json_safe(value: Any) -> Any:
    if hasattr(value, "isoformat"):
        return value.isoformat()
    if isinstance(value, list):
        return [_json_safe(item) for item in value]
    if isinstance(value, dict):
        return {key: _json_safe(item) for key, item in value.items()}
    return value


async def _provider_response(settings: Settings, action: AssistantAction, context: dict[str, Any]) -> str:
    prompt = (
        "You are BrokerFlow's assistant. Use only facts in the supplied CRM JSON. "
        "Do not infer or invent facts. Clearly say when information is missing. "
        f"Task: {action.value}. Return concise, professional plain text. CRM JSON: "
        + json.dumps(_json_safe(context), ensure_ascii=False)
    )
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                f"{settings.ai_api_base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {settings.ai_api_key}"},
                json={"model": settings.ai_model, "messages": [{"role": "user", "content": prompt}], "temperature": 0.2},
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            if not isinstance(content, str) or not content.strip():
                raise ValueError("Provider returned empty content")
            return content.strip()[:6000]
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
        logger.warning("Broker Assistant provider request failed (%s).", type(exc).__name__)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="AI assistant provider is temporarily unavailable.") from exc


async def answer(db: AsyncDatabase, settings: Settings, request: AssistantRequest) -> AssistantResponse:
    context = await _context(db, request)
    if settings.ai_api_key and settings.ai_api_key.strip():
        content = await _provider_response(settings, request.action, context)
        return AssistantResponse(action=request.action, content=content, source="ai", label="AI generated")
    return AssistantResponse(action=request.action, content=_fallback(request.action, context), source="rule_based", label="Rule-based demo (AI_API_KEY not configured)")
