"""Shared test double for routes that require a signed-in broker."""

from datetime import UTC, datetime

from app.core.security import get_current_user
from app.schemas.auth import UserPublic

TEST_USER = UserPublic.model_validate(
    {
        "_id": "507f1f77bcf86cd799439011",
        "full_name": "Test Agent",
        "email": "agent@example.com",
        "created_at": datetime(2026, 1, 1, tzinfo=UTC),
        "updated_at": datetime(2026, 1, 1, tzinfo=UTC),
    }
)


def bypass_auth(app) -> None:
    """Treat every protected request in this app as the shared test broker."""
    app.dependency_overrides[get_current_user] = lambda: TEST_USER
