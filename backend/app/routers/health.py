import logging
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.database.connection import get_db

logger = logging.getLogger("taskmind")
router = APIRouter(prefix="/health", tags=["Health"])


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"


class ReadyResponse(HealthResponse):
    database: Literal["connected"] = "connected"


@router.get("")
def health() -> HealthResponse:
    """The process is running. Used by Render; does not touch the database."""
    return HealthResponse()


@router.get("/ready")
def ready(db: Annotated[Session, Depends(get_db)]) -> ReadyResponse:
    """The API can reach PostgreSQL. Also wakes a sleeping database."""
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        logger.error("Database check failed: %s", type(exc).__name__)
        raise AppError(503, "database_unavailable", "The database is not reachable.") from exc
    return ReadyResponse()
