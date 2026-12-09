"""Efficient MongoDB reads for dashboard analytics."""

import asyncio
from datetime import UTC, datetime
from typing import Any

from pymongo.asynchronous.database import AsyncDatabase

from app.models.collections import (
    BUYERS_COLLECTION,
    FOLLOW_UPS_COLLECTION,
    PROPERTY_VISITS_COLLECTION,
)
from app.schemas.dashboard import DashboardAnalytics


async def _status_counts(collection: Any, field: str) -> dict[str, int]:
    cursor = await collection.aggregate(
        [{"$group": {"_id": f"${field}", "count": {"$sum": 1}}}]
    )
    rows = await cursor.to_list(length=None)
    return {str(row["_id"]): row["count"] for row in rows if row["_id"] is not None}


async def get_dashboard_analytics(db: AsyncDatabase) -> DashboardAnalytics:
    """Return counts, pipeline distribution, and bounded activity lists."""
    buyers = db[BUYERS_COLLECTION]
    visits = db[PROPERTY_VISITS_COLLECTION]
    follow_ups = db[FOLLOW_UPS_COLLECTION]
    buyer_counts, visit_counts, follow_up_counts = await asyncio.gather(
        _status_counts(buyers, "status"),
        _status_counts(visits, "status"),
        _status_counts(follow_ups, "status"),
    )

    now = datetime.now(UTC)
    pending = follow_ups.find(
        {"status": "Pending", "due_date": {"$gte": now}}
    ).sort("due_date", 1).limit(6)
    recent_visits = visits.find().sort("updated_at", -1).limit(8)
    upcoming_docs, visit_docs = await asyncio.gather(
        pending.to_list(length=6), recent_visits.to_list(length=8)
    )

    buyer_ids = {doc.get("buyer_id") for doc in upcoming_docs + visit_docs if doc.get("buyer_id")}
    buyer_docs = await buyers.find(
        {"_id": {"$in": list(buyer_ids)}}, {"name": 1}
    ).to_list(length=len(buyer_ids)) if buyer_ids else []
    buyer_names = {doc["_id"]: doc.get("name", "Unknown buyer") for doc in buyer_docs}

    def serialize(doc: dict[str, Any]) -> dict[str, Any]:
        return {
            key: str(value) if key in {"buyer_id", "visit_id"} and value is not None else value
            for key, value in doc.items() if key != "_id"
        }

    upcoming = [
        {**serialize(doc), "id": str(doc["_id"]), "buyer_name": buyer_names.get(doc.get("buyer_id"), "Unknown buyer")}
        for doc in upcoming_docs
    ]
    activities = [
        {
            "id": str(doc["_id"]),
            "buyer_id": str(doc.get("buyer_id", "")),
            "buyer_name": buyer_names.get(doc.get("buyer_id"), "Unknown buyer"),
            "property_title": doc.get("property_title", "Property visit"),
            "status": doc.get("status", "scheduled"),
            "visit_date": doc.get("visit_date"),
            "updated_at": doc.get("updated_at"),
        }
        for doc in visit_docs
    ]

    return DashboardAnalytics(
        metrics={
            "total_buyers": sum(buyer_counts.values()),
            "new_leads": buyer_counts.get("New Lead", 0),
            "visits_scheduled": visit_counts.get("scheduled", 0),
            "visits_completed": visit_counts.get("completed", 0),
            "pending_follow_ups": follow_up_counts.get("Pending", 0),
            "closed_deals": buyer_counts.get("Closed", 0),
        },
        pipeline=[{"stage": stage, "count": buyer_counts.get(stage, 0)} for stage in (
            "New Lead", "Contacted", "Visit Scheduled", "Visit Completed", "Negotiation", "Closed", "Lost"
        )],
        upcoming_follow_ups=upcoming,
        recent_activities=activities,
    )
