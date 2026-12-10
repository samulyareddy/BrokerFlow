"""Application settings loaded via Pydantic v2."""

from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """BrokerFlow API configuration."""

    app_name: str = Field(default="BrokerFlow API")
    app_version: str = Field(default="0.1.0")
    environment: str = Field(default="development")
    host: str = Field(default="0.0.0.0")
    port: int = Field(default=8000)
    mongodb_uri: str | None = Field(default=None)
    database_name: str = Field(default="brokerflow")
    mongodb_server_selection_timeout_ms: int = Field(default=3000)
    ai_api_key: str | None = Field(default=None)
    ai_model: str = Field(default="gpt-4o-mini")
    ai_api_base_url: str = Field(default="https://api.openai.com/v1")
    cors_origins: list[str] = Field(
        default=["http://localhost:5173", "http://127.0.0.1:5173"]
    )
    jwt_secret: str = Field(default="brokerflow-dev-jwt-secret-change-me")
    jwt_algorithm: str = Field(default="HS256")
    access_token_expire_minutes: int = Field(default=60 * 24 * 7)

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
