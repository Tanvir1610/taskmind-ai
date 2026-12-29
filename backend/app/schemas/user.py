import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, EmailStr, Field, StringConstraints

from app.models.enums import Theme
from app.schemas.common import RequestModel, ResponseModel, no_null_characters
from app.utils.time import is_valid_timezone


def _known_timezone(value: str) -> str:
    if not is_valid_timezone(value):
        raise ValueError("Unknown time zone")
    return value


Name = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=100),
    AfterValidator(no_null_characters),
]
Email = Annotated[EmailStr, AfterValidator(str.lower)]
# The upper limit stops someone tying up the server by hashing enormous passwords.
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]
ExistingPassword = Annotated[str, Field(min_length=1, max_length=128)]
Timezone = Annotated[str, AfterValidator(_known_timezone)]


class RegisterRequest(RequestModel):
    name: Name
    email: Email
    password: NewPassword
    timezone: Timezone = "UTC"


class LoginRequest(RequestModel):
    email: Email
    password: ExistingPassword


class ProfileUpdate(RequestModel):
    # Fields may be left out, but not set to null: defaults are not validated.
    name: Name = None
    timezone: Timezone = None
    theme: Theme = None


class ChangePasswordRequest(RequestModel):
    current_password: ExistingPassword
    new_password: NewPassword


class DeleteAccountRequest(RequestModel):
    password: ExistingPassword


class UserOut(ResponseModel):
    """Lists what may leave the server. The password hash is deliberately absent."""

    id: uuid.UUID
    name: str
    email: str
    timezone: str
    theme: Theme
    created_at: datetime


class TokenOut(ResponseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserOut
