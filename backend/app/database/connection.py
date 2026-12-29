"""Database engine and the per-request session."""

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

engine = create_engine(
    get_settings().database_url,
    # Neon suspends when idle and drops connections; test each one before using it.
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=5,
    # prepare_threshold=None keeps us compatible with pooled (PgBouncer) connections.
    connect_args={"connect_timeout": 15, "prepare_threshold": None},
)

SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_db() -> Generator[Session]:
    """FastAPI dependency. Closing the session rolls back anything not committed."""
    with SessionLocal() as session:
        yield session
