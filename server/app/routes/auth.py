"""Signup, login, and current-user routes."""

from fastapi import APIRouter, Depends, status
from pymongo.asynchronous.database import AsyncDatabase

from app.core.database import get_db
from app.core.security import get_current_user
from app.schemas.auth import AuthResponse, LoginRequest, SignupRequest, UserPublic
from app.services import auth_service

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post(
    "/signup",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a broker account",
)
async def signup_endpoint(
    payload: SignupRequest,
    db: AsyncDatabase = Depends(get_db),
) -> AuthResponse:
    """Register a new broker and return an access token."""
    return await auth_service.signup(db, payload)


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Log in with email and password",
)
async def login_endpoint(
    payload: LoginRequest,
    db: AsyncDatabase = Depends(get_db),
) -> AuthResponse:
    """Authenticate a broker and return an access token."""
    return await auth_service.login(db, payload)


@router.get(
    "/me",
    response_model=UserPublic,
    summary="Get the signed-in broker",
)
async def current_user_endpoint(
    current_user: UserPublic = Depends(get_current_user),
) -> UserPublic:
    """Return the broker account for the current access token."""
    return current_user
