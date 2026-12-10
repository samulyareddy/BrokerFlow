"""Authentication request and response models."""

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.common import MongoResponseMixin


class SignupRequest(BaseModel):
    """New broker account details."""

    full_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Full name is required.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class LoginRequest(BaseModel):
    """Credentials for an existing broker account."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class UserPublic(MongoResponseMixin):
    """Broker account details safe to return to the browser."""

    full_name: str
    email: EmailStr


class AuthResponse(BaseModel):
    """Access token plus the signed-in broker profile."""

    access_token: str
    token_type: str = "bearer"
    user: UserPublic
