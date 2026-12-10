"""Password hashing, JWT access tokens, and the current-user dependency."""

import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.database import get_db
from app.models.collections import USERS_COLLECTION, to_object_id
from app.schemas.auth import UserPublic

_PASSWORD_ALGORITHM = "pbkdf2_sha256"
_PASSWORD_ITERATIONS = 210_000
_bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    """Hash a password with PBKDF2-SHA256 and a random salt."""
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("ascii"),
        _PASSWORD_ITERATIONS,
    ).hex()
    return f"{_PASSWORD_ALGORITHM}${_PASSWORD_ITERATIONS}${salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Return True when the password matches a stored PBKDF2 hash."""
    try:
        algorithm, iterations_text, salt, digest = stored_hash.split("$", 3)
        iterations = int(iterations_text)
    except (AttributeError, TypeError, ValueError):
        return False
    if algorithm != _PASSWORD_ALGORITHM or iterations < 1 or iterations > 1_000_000:
        return False
    candidate = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("ascii"),
        iterations,
    ).hex()
    return hmac.compare_digest(candidate, digest)


def create_access_token(user_id: str, email: str) -> str:
    """Create a signed JWT for the given broker account."""
    settings = get_settings()
    expires_at = datetime.now(UTC) + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {"sub": user_id, "email": email, "exp": expires_at}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def _credentials_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated.",
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: AsyncDatabase = Depends(get_db),
) -> UserPublic:
    """Load the broker account represented by the Authorization bearer token."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise _credentials_error()

    settings = get_settings()
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
        user_id = to_object_id(str(payload.get("sub", "")))
    except (jwt.PyJWTError, ValueError, TypeError):
        raise _credentials_error() from None

    document = await db[USERS_COLLECTION].find_one({"_id": user_id})
    if document is None:
        raise _credentials_error()
    return UserPublic.model_validate(document)
