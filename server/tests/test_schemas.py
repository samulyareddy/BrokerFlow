"""Tests for Pydantic v2 schemas and MongoDB document conventions."""

from datetime import UTC, datetime

import pytest
from bson import ObjectId
from pydantic import ValidationError

from app.models.collections import (
    BUYERS_COLLECTION,
    FOLLOW_UPS_COLLECTION,
    PROPERTY_VISITS_COLLECTION,
    prepare_insert_document,
    prepare_update_document,
    to_object_id,
)
from app.schemas import (
    BuyerCreate,
    BuyerResponse,
    BuyerStatus,
    BuyerUpdate,
    FollowUpChannel,
    FollowUpCreate,
    FollowUpResponse,
    FollowUpStatus,
    PropertyVisitCreate,
    PropertyVisitResponse,
    VisitFeedback,
    VisitStatus,
)


def test_collection_constants_and_document_helpers() -> None:
    """Verify MongoDB collection names and insert/update document helpers."""
    assert BUYERS_COLLECTION == "buyers"
    assert PROPERTY_VISITS_COLLECTION == "property_visits"
    assert FOLLOW_UPS_COLLECTION == "follow_ups"

    oid = ObjectId()
    assert to_object_id(str(oid)) == oid
    assert to_object_id(oid) == oid
    with pytest.raises(ValueError):
        to_object_id("invalid-oid")

    inserted = prepare_insert_document({"name": "Asha Rao"})
    assert "created_at" in inserted and "updated_at" in inserted
    assert inserted["created_at"].tzinfo == UTC

    updated = prepare_update_document({"name": "Asha R.", "notes": None})
    assert updated["name"] == "Asha R."
    assert "notes" not in updated
    assert updated["updated_at"].tzinfo == UTC


def test_buyer_valid_and_response_serialization() -> None:
    """Verify valid BuyerCreate, BuyerUpdate, and BuyerResponse with ObjectId."""
    buyer = BuyerCreate(
        name="  Rohan Mehta ",
        email="rohan@example.com",
        phone="+91 98765-43210",
        budget=0,
        preferred_locations=["Indiranagar", "Koramangala"],
        property_type="3BHK Apartment",
        status=BuyerStatus.NEW_LEAD,
    )
    assert buyer.name == "Rohan Mehta"
    assert buyer.phone == "+919876543210"
    assert buyer.budget == 0

    oid = ObjectId()
    now = datetime.now(UTC)
    resp = BuyerResponse.model_validate(
        {
            "_id": oid,
            **buyer.model_dump(),
            "created_at": now,
            "updated_at": now,
        }
    )
    assert resp.id == str(oid)
    json_data = resp.model_dump(mode="json")
    assert json_data["id"] == str(oid)
    assert isinstance(json_data["created_at"], str)

    partial = BuyerUpdate(budget=7500000)
    assert partial.budget == 7500000


@pytest.mark.parametrize(
    "overrides",
    [
        {"name": ""},
        {"email": "not-an-email"},
        {"phone": "abc-123"},
        {"phone": "12345"},
        {"budget": -100},
        {"status": "unknown_status"},
    ],
)
def test_buyer_invalid_inputs(overrides: dict) -> None:
    """Verify BuyerCreate rejects invalid name, email, phone, budget, or status."""
    payload = {
        "name": "Priya Nair",
        "email": "priya@example.com",
        "phone": "+919811122233",
        "budget": 5000000,
        **overrides,
    }
    with pytest.raises(ValidationError):
        BuyerCreate(**payload)


def test_buyer_missing_required_fields() -> None:
    """Verify BuyerCreate rejects missing required fields."""
    with pytest.raises(ValidationError):
        BuyerCreate(name="Only Name")  # type: ignore[call-arg]

    with pytest.raises(ValidationError):
        BuyerUpdate(budget=-1)


def test_visit_feedback_exact_fields() -> None:
    """VisitFeedback must have exactly the three required feedback fields."""
    assert set(VisitFeedback.model_fields.keys()) == {
        "property_feedback",
        "location_feedback",
        "budget_feedback",
    }

    feedback = VisitFeedback(
        property_feedback="Spacious living room and good natural light.",
        location_feedback="Close to metro station and schools.",
        budget_feedback="Slightly above target, open to negotiation.",
    )
    assert feedback.property_feedback.startswith("Spacious")

    with pytest.raises(ValidationError):
        VisitFeedback(
            property_feedback="Good",
            location_feedback="Good",
        )  # type: ignore[call-arg]

    with pytest.raises(ValidationError):
        VisitFeedback(
            property_feedback="Good",
            location_feedback="Good",
            budget_feedback="Okay",
            extra_field="not allowed",  # type: ignore[call-arg]
        )


def test_property_visit_valid_and_invalid() -> None:
    """Verify PropertyVisitCreate/Response validation for ObjectIds, dates, and status."""
    buyer_oid = ObjectId()
    visit_oid = ObjectId()
    feedback = VisitFeedback(
        property_feedback="Well-maintained building.",
        location_feedback="Quiet residential street.",
        budget_feedback="Fits within budget.",
    )

    visit = PropertyVisitCreate(
        buyer_id=buyer_oid,  # type: ignore[arg-type]
        property_title="Skyline Residency 402",
        property_address="12 MG Road, Bengaluru",
        visit_date="2026-12-15T10:30:00Z",  # type: ignore[arg-type]
        status=VisitStatus.COMPLETED,
        feedback=feedback,
    )
    assert visit.buyer_id == str(buyer_oid)
    assert visit.visit_date.tzinfo == UTC

    now = datetime.now(UTC)
    resp = PropertyVisitResponse.model_validate(
        {
            "_id": visit_oid,
            **visit.model_dump(),
            "created_at": now,
            "updated_at": now,
        }
    )
    assert resp.id == str(visit_oid)
    assert resp.feedback is not None

    for bad_date in ("not-a-date", "2026-02-30", "", True):
        with pytest.raises(ValidationError):
            PropertyVisitCreate(
                buyer_id=str(buyer_oid),
                property_title="Skyline Residency 402",
                property_address="12 MG Road, Bengaluru",
                visit_date=bad_date,  # type: ignore[arg-type]
            )

    with pytest.raises(ValidationError):
        PropertyVisitCreate(
            buyer_id="not-an-object-id",
            property_title="Skyline Residency 402",
            property_address="12 MG Road, Bengaluru",
            visit_date="2026-12-15",  # type: ignore[arg-type]
        )


def test_follow_up_valid_and_invalid() -> None:
    """Verify FollowUpCreate/Response validation for dates, statuses, and missing fields."""
    buyer_oid = ObjectId()
    visit_oid = ObjectId()
    follow_up_oid = ObjectId()

    follow_up = FollowUpCreate(
        buyer_id=str(buyer_oid),
        visit_id=str(visit_oid),
        due_date="2026-12-20",  # type: ignore[arg-type]
        purpose="Share floor plan and revised price sheet.",
        channel=FollowUpChannel.WHATSAPP,
        status=FollowUpStatus.PENDING,
    )
    assert follow_up.due_date == datetime(2026, 12, 20, tzinfo=UTC)

    now = datetime.now(UTC)
    resp = FollowUpResponse.model_validate(
        {
            "_id": follow_up_oid,
            **follow_up.model_dump(),
            "created_at": now,
            "updated_at": now,
        }
    )
    assert resp.id == str(follow_up_oid)
    assert resp.model_dump(mode="json")["due_date"].startswith("2026-12-20")

    with pytest.raises(ValidationError):
        FollowUpCreate(
            buyer_id=str(buyer_oid),
            due_date="2026-13-45",  # type: ignore[arg-type]
            purpose="Invalid month/day.",
        )

    with pytest.raises(ValidationError):
        FollowUpCreate(
            buyer_id=str(buyer_oid),
            due_date="2026-12-20",  # type: ignore[arg-type]
            status="invalid_status",  # type: ignore[arg-type]
            purpose="Invalid status.",
        )

    with pytest.raises(ValidationError):
        FollowUpCreate(
            buyer_id=str(buyer_oid),
            due_date="2026-12-20",  # type: ignore[arg-type]
        )  # type: ignore[call-arg]

