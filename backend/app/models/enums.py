"""Allowed values, shared by the database constraints and (later) the API schemas."""

from enum import StrEnum


class Theme(StrEnum):
    SYSTEM = "system"
    LIGHT = "light"
    DARK = "dark"


class TaskStatus(StrEnum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class Priority(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class Category(StrEnum):
    WORK = "work"
    PERSONAL = "personal"
    EDUCATION = "education"
    DEVELOPMENT = "development"
    HEALTH = "health"
    FINANCE = "finance"
    OTHER = "other"


class CategorySource(StrEnum):
    USER = "user"
    AI = "ai"


class AIFeature(StrEnum):
    SUMMARIZE = "summarize"
    CATEGORIZE = "categorize"
    PRIORITIZE = "prioritize"
    ASSISTANT = "assistant"


class AIStatus(StrEnum):
    SUCCESS = "success"
    ERROR = "error"


def one_of(column: str, enum: type[StrEnum]) -> str:
    """SQL for a CHECK constraint. Values come from the enums above, never from users."""
    values = ", ".join(f"'{member.value}'" for member in enum)
    return f"{column} IN ({values})"
