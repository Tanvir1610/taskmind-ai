import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, IdMixin
from app.models.enums import AIFeature, AIStatus, one_of


class AIInteraction(IdMixin, CreatedAtMixin, Base):
    """One row per AI request: used for daily limits and debugging, never for prompt text."""

    __tablename__ = "ai_interactions"
    __table_args__ = (
        CheckConstraint(one_of("feature", AIFeature), name="feature_valid"),
        CheckConstraint(one_of("status", AIStatus), name="status_valid"),
        # Makes "how many requests has this user made today?" fast.
        Index(None, "user_id", "created_at"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    # SET NULL: deleting a task or note must not reset the user's daily AI count.
    task_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("tasks.id", ondelete="SET NULL"), index=True
    )
    note_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("notes.id", ondelete="SET NULL"), index=True
    )
    feature: Mapped[str] = mapped_column(String(20))
    model: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(10))
    error_code: Mapped[str | None] = mapped_column(String(50))
    latency_ms: Mapped[int]
