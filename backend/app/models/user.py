from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin
from app.models.enums import Theme, one_of


class User(IdMixin, TimestampMixin, Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(one_of("theme", Theme), name="theme_valid"),
        # Stops Sam@x.com and sam@x.com becoming two accounts.
        CheckConstraint("email = lower(email)", name="email_lowercase"),
    )

    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    # Copied into every token. Raising it on a password change logs out old sessions.
    token_version: Mapped[int] = mapped_column(server_default="0")
    # IANA name, e.g. Asia/Kolkata. Decides what "today" and "overdue" mean for this user.
    timezone: Mapped[str] = mapped_column(String(64), server_default="UTC")
    theme: Mapped[str] = mapped_column(String(10), server_default=Theme.SYSTEM.value)
