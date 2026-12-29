"""Application settings, read from environment variables or backend/.env."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


def to_sqlalchemy_url(url: str) -> str:
    """Hosts hand out postgres:// or postgresql:// URLs; SQLAlchemy needs the driver named."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


class Settings(BaseSettings):
    # hide_input_in_errors stops a bad secret being printed in startup logs.
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_ignore_empty=True,
        extra="ignore",
        hide_input_in_errors=True,
    )

    # Required: the app refuses to start without these two.
    database_url: str
    jwt_secret: SecretStr = Field(min_length=32)

    # Tokens cannot be recalled one by one, so they last a working day at most.
    access_token_minutes: int = Field(default=480, gt=0)

    # Optional: without a key the app runs, but AI features are unavailable.
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_timeout_seconds: int = Field(default=30, gt=0)
    # Per user, so one account cannot use up the whole project's Gemini quota.
    ai_daily_limit: int = Field(default=50, gt=0)

    cors_origins: str = "http://localhost:5173"

    @field_validator("database_url")
    @classmethod
    def _normalise_database_url(cls, value: str) -> str:
        url = to_sqlalchemy_url(value.strip())
        if not url.startswith("postgresql+psycopg://"):
            raise ValueError("DATABASE_URL must be a PostgreSQL connection string")
        return url

    @property
    def cors_origin_list(self) -> list[str]:
        # Browsers send origins without a trailing slash, so strip any we were given.
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
