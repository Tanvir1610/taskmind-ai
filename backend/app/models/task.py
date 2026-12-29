import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin
from app.models.enums import Category, CategorySource, Priority, TaskStatus, one_of


class Task(IdMixin, TimestampMixin, Base):
    """There is no "overdue" column: it depends on the clock, so it is worked out on read."""

    __tablename__ = "tasks"
    __table_args__ = (
        CheckConstraint(one_of("status", TaskStatus), name="status_valid"),
        CheckConstraint(one_of("priority", Priority), name="priority_valid"),
        CheckConstraint(one_of("category", Category), name="category_valid"),
        CheckConstraint(one_of("category_source", CategorySource), name="category_source_valid"),
        CheckConstraint("importance BETWEEN 1 AND 5", name="importance_range"),
        CheckConstraint("estimated_minutes > 0", name="estimated_minutes_positive"),
        # A task is completed if, and only if, it has a completion time.
        CheckConstraint(
            "(status = 'completed') = (completed_at IS NOT NULL)", name="completed_at_matches"
        ),
        Index(None, "user_id", "status"),
        Index(None, "user_id", "deadline"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, server_default="")
    status: Mapped[str] = mapped_column(String(20), server_default=TaskStatus.TODO.value)
    priority: Mapped[str] = mapped_column(String(10), server_default=Priority.MEDIUM.value)
    category: Mapped[str] = mapped_column(String(20), server_default=Category.OTHER.value)
    category_source: Mapped[str] = mapped_column(
        String(10), server_default=CategorySource.USER.value
    )
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Left empty when the user has not said, so the AI is never told something invented.
    estimated_minutes: Mapped[int | None]
    importance: Mapped[int | None]
    ai_summary: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
