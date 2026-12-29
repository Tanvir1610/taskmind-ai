"""Password hashing, access tokens, and the "who is calling?" dependency."""

import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from typing import Annotated

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.database.connection import get_db
from app.models import User
from app.utils.time import utc_now

ALGORITHM = "HS256"

# Argon2id with a random salt per password. It uses a lot of memory on purpose, to slow down
# attackers. These are OWASP's recommended settings for small servers: 19 MiB per check. The
# library's default of 64 MiB used 786 MB for 60 logins at once; Render's free plan has 512.
password_hasher = PasswordHash([Argon2Hasher(time_cost=2, memory_cost=19_456, parallelism=1)])
# Only these threads hash, so many logins at once queue up instead of each taking memory.
_hashing_threads = ThreadPoolExecutor(max_workers=2, thread_name_prefix="hashing")

# Checked when an email is unknown, so both kinds of failed login take the same time
# and response speed does not reveal who has an account.
_DUMMY_HASH = password_hasher.hash("no-account-has-this-password")


def hash_password(password: str) -> str:
    return _hashing_threads.submit(password_hasher.hash, password).result()


def verify_password(password: str, password_hash: str | None) -> bool:
    check = _hashing_threads.submit(password_hasher.verify, password, password_hash or _DUMMY_HASH)
    return check.result() and password_hash is not None


def create_access_token(user: User) -> str:
    settings = get_settings()
    now = utc_now()
    claims = {
        "sub": str(user.id),
        "ver": user.token_version,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
    }
    return jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm=ALGORITHM)


def _unauthorized(code: str, message: str) -> AppError:
    return AppError(401, code, message, headers={"WWW-Authenticate": "Bearer"})


def get_current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
    ],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    if credentials is None:
        raise _unauthorized("not_authenticated", "Please log in.")
    try:
        claims = jwt.decode(
            credentials.credentials,
            get_settings().jwt_secret.get_secret_value(),
            # Fixed here, never read from the token, so a forged "alg: none" is refused.
            algorithms=[ALGORITHM],
            options={"require": ["sub", "ver", "exp"]},
        )
        user_id = uuid.UUID(claims["sub"])
    except jwt.ExpiredSignatureError as exc:
        raise _unauthorized(
            "token_expired", "Your session has expired. Please log in again."
        ) from exc
    except (jwt.InvalidTokenError, ValueError) as exc:
        raise _unauthorized("invalid_token", "Please log in again.") from exc

    user = db.get(User, user_id)
    if user is None or user.token_version != claims["ver"]:
        raise _unauthorized("invalid_token", "Please log in again.")
    return user


DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
