"""Broker account registration and login."""

from fastapi import HTTPException, status
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.core.security import create_access_token, hash_password, verify_password
from app.models.collections import USERS_COLLECTION, prepare_insert_document
from app.schemas.auth import AuthResponse, LoginRequest, SignupRequest, UserPublic

_DUPLICATE_ACCOUNT = "An account with this email already exists."
_INVALID_CREDENTIALS = "Invalid email or password."


async def _users(db: AsyncDatabase):
    collection = db[USERS_COLLECTION]
    await collection.create_index("email", unique=True)
    return collection


def _auth_response(document: dict) -> AuthResponse:
    user = UserPublic.model_validate(document)
    return AuthResponse(
        access_token=create_access_token(user.id, str(user.email)),
        user=user,
    )


async def signup(db: AsyncDatabase, payload: SignupRequest) -> AuthResponse:
    """Create a broker account and return an access token."""
    collection = await _users(db)
    existing = await collection.find_one({"email": payload.email})
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_DUPLICATE_ACCOUNT,
        )

    document = prepare_insert_document(
        {
            "full_name": payload.full_name,
            "email": payload.email,
            "password_hash": hash_password(payload.password),
        }
    )
    try:
        result = await collection.insert_one(document)
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_DUPLICATE_ACCOUNT,
        ) from exc

    document["_id"] = result.inserted_id
    return _auth_response(document)


async def login(db: AsyncDatabase, payload: LoginRequest) -> AuthResponse:
    """Verify credentials and return an access token."""
    collection = await _users(db)
    document = await collection.find_one({"email": payload.email})
    password_hash = document.get("password_hash") if document else None
    if document is None or not verify_password(payload.password, password_hash or ""):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=_INVALID_CREDENTIALS,
        )
    return _auth_response(document)
