from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import hash_password, verify_password
from app.models import User
from app.schemas.user import LoginRequest, ProfileUpdate, RegisterRequest


def register(db: Session, data: RegisterRequest) -> User:
    user = User(
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        timezone=data.timezone,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        # Relying on the unique constraint is safe even if two people register at once;
        # checking first and inserting second is not.
        db.rollback()
        raise AppError(409, "email_taken", "An account with this email already exists.") from exc
    return user


def authenticate(db: Session, data: LoginRequest) -> User:
    user = db.scalar(select(User).where(User.email == data.email))
    if not verify_password(data.password, user.password_hash if user else None):
        # The same message for both cases, so it does not reveal which emails exist.
        raise AppError(401, "invalid_credentials", "Incorrect email or password.")
    return user


def update_profile(db: Session, user: User, data: ProfileUpdate) -> User:
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    return user


def _require_password(user: User, password: str) -> None:
    # 403, not 401: the login is fine, so the frontend must not log the user out.
    if not verify_password(password, user.password_hash):
        raise AppError(403, "wrong_password", "Your current password is incorrect.")


def change_password(db: Session, user: User, current: str, new: str) -> User:
    _require_password(user, current)
    user.password_hash = hash_password(new)
    user.token_version = User.token_version + 1  # invalidates every token issued so far
    db.commit()
    return user


def delete_account(db: Session, user: User, password: str) -> None:
    _require_password(user, password)
    db.delete(user)  # the database cascades to tasks, notes and AI logs
    db.commit()
