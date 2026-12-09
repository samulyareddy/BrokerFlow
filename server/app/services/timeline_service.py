"""Service layer for assembling a buyer's chronological activity timeline."""

from fastapi import HTTPException, status
from pymongo.asynchronous.database import AsyncDatabase

from app.models.collections import (
    BUYERS_COLLECTION,
    FOLLOW_UPS_COLLECTION,
    PROPERTY_VISITS_COLLECTION,
    VISIT_FEEDBACK_COLLECTION,
    to_object_id,
)
from app.schemas.timeline import TimelineEvent, TimelineEventType


async def get_buyer_timeline(
    db: AsyncDatabase, buyer_id: str
) -> list[TimelineEvent]:
    """Build a chronological list of verified CRM activities for a buyer."""
    try:
        buyer_oid = to_object_id(buyer_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid buyer ID format.",
        ) from exc

    buyer = await db[BUYERS_COLLECTION].find_one({"_id": buyer_oid})
    if buyer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Buyer not found.",
        )

    events: list[TimelineEvent] = []

    if buyer.get("created_at") is not None:
        events.append(
            TimelineEvent(
                id=f"buyer-created-{buyer_oid}",
                event_type=TimelineEventType.BUYER_CREATED,
                title="Buyer Profile Created",
                description=f"{buyer.get('name', 'Buyer')} added to BrokerFlow ({buyer.get('status', 'New Lead')}).",
                timestamp=buyer["created_at"],
                metadata={"status": buyer.get("status")},
            )
        )

    for idx, entry in enumerate(buyer.get("stage_history") or []):
        if isinstance(entry, dict) and entry.get("changed_at") is not None:
            from_stage = entry.get("from_stage")
            to_stage = entry.get("to_stage", "")
            desc = (
                f"Stage moved from {from_stage} to {to_stage}."
                if from_stage
                else f"Stage changed to {to_stage}."
            )
            events.append(
                TimelineEvent(
                    id=f"stage-{buyer_oid}-{idx}",
                    event_type=TimelineEventType.STAGE_CHANGED,
                    title=f"Pipeline Stage: {to_stage}",
                    description=desc,
                    timestamp=entry["changed_at"],
                    metadata={"from_stage": from_stage, "to_stage": to_stage},
                )
            )

    visits = await (
        db[PROPERTY_VISITS_COLLECTION]
        .find({"buyer_id": buyer_oid})
        .to_list(length=None)
    )
    visit_titles: dict[str, str] = {}
    for visit in visits:
        vid = str(visit["_id"])
        title = visit.get("property_title", "Property Visit")
        address = visit.get("property_address", "")
        visit_titles[vid] = title

        if visit.get("created_at") is not None:
            events.append(
                TimelineEvent(
                    id=f"visit-scheduled-{vid}",
                    event_type=TimelineEventType.VISIT_SCHEDULED,
                    title=f"Visit Scheduled: {title}",
                    description=address or "Property viewing scheduled.",
                    timestamp=visit["created_at"],
                    metadata={
                        "visit_id": vid,
                        "visit_date": visit.get("visit_date"),
                    },
                )
            )

        v_status = visit.get("status")
        if v_status == "completed" and visit.get("updated_at") is not None:
            events.append(
                TimelineEvent(
                    id=f"visit-completed-{vid}",
                    event_type=TimelineEventType.VISIT_COMPLETED,
                    title=f"Visit Completed: {title}",
                    description=f"Completed viewing at {address}."
                    if address
                    else "Completed property viewing.",
                    timestamp=visit["updated_at"],
                    metadata={"visit_id": vid},
                )
            )
        elif v_status == "cancelled" and visit.get("updated_at") is not None:
            events.append(
                TimelineEvent(
                    id=f"visit-cancelled-{vid}",
                    event_type=TimelineEventType.VISIT_CANCELLED,
                    title=f"Visit Cancelled: {title}",
                    description=address or "Property viewing was cancelled.",
                    timestamp=visit["updated_at"],
                    metadata={"visit_id": vid},
                )
            )
        elif v_status == "no_show" and visit.get("updated_at") is not None:
            events.append(
                TimelineEvent(
                    id=f"visit-noshow-{vid}",
                    event_type=TimelineEventType.VISIT_NO_SHOW,
                    title=f"Visit No Show: {title}",
                    description=address or "Buyer did not attend scheduled visit.",
                    timestamp=visit["updated_at"],
                    metadata={"visit_id": vid},
                )
            )

    feedbacks = await (
        db[VISIT_FEEDBACK_COLLECTION]
        .find({"buyer_id": buyer_oid})
        .to_list(length=None)
    )
    for fb in feedbacks:
        fb_ts = fb.get("updated_at") or fb.get("created_at")
        if fb_ts is None:
            continue
        vid = str(fb.get("visit_id", ""))
        visit_label = visit_titles.get(vid, "Property Visit")
        events.append(
            TimelineEvent(
                id=f"feedback-{fb['_id']}",
                event_type=TimelineEventType.FEEDBACK_SUBMITTED,
                title=f"Visit Feedback Submitted: {visit_label}",
                description="Recorded Property, Location, and Budget feedback.",
                timestamp=fb_ts,
                metadata={
                    "visit_id": vid,
                    "property_feedback": fb.get("property_feedback", ""),
                    "location_feedback": fb.get("location_feedback", ""),
                    "budget_feedback": fb.get("budget_feedback", ""),
                },
            )
        )

    follow_ups = await (
        db[FOLLOW_UPS_COLLECTION]
        .find({"buyer_id": buyer_oid})
        .to_list(length=None)
    )
    for fu in follow_ups:
        fu_id = str(fu["_id"])
        purpose = fu.get("purpose", "Follow-up reminder")
        if fu.get("created_at") is not None:
            events.append(
                TimelineEvent(
                    id=f"followup-created-{fu_id}",
                    event_type=TimelineEventType.FOLLOW_UP_CREATED,
                    title="Follow-up Reminder Created",
                    description=purpose,
                    timestamp=fu["created_at"],
                    metadata={
                        "follow_up_id": fu_id,
                        "due_date": fu.get("due_date"),
                    },
                )
            )

        fu_status = fu.get("status")
        if fu_status == "Completed" and fu.get("updated_at") is not None:
            events.append(
                TimelineEvent(
                    id=f"followup-completed-{fu_id}",
                    event_type=TimelineEventType.FOLLOW_UP_COMPLETED,
                    title="Follow-up Completed",
                    description=purpose,
                    timestamp=fu["updated_at"],
                    metadata={"follow_up_id": fu_id},
                )
            )
        elif fu_status == "Cancelled" and fu.get("updated_at") is not None:
            events.append(
                TimelineEvent(
                    id=f"followup-cancelled-{fu_id}",
                    event_type=TimelineEventType.FOLLOW_UP_CANCELLED,
                    title="Follow-up Cancelled",
                    description=purpose,
                    timestamp=fu["updated_at"],
                    metadata={"follow_up_id": fu_id},
                )
            )

    events.sort(key=lambda item: item.timestamp)
    return events

