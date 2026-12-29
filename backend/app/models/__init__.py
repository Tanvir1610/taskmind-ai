"""Importing every model here registers it with Base.metadata, which Alembic reads."""

from app.models.ai_interaction import AIInteraction
from app.models.base import Base
from app.models.note import Note
from app.models.task import Task
from app.models.user import User

__all__ = ["AIInteraction", "Base", "Note", "Task", "User"]
