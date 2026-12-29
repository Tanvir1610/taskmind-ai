"""Building blocks shared by the request and response schemas."""

from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict, StringConstraints


class RequestModel(BaseModel):
    # A misspelt field is an error rather than being silently ignored.
    model_config = ConfigDict(extra="forbid")


class ResponseModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page[Item](BaseModel):
    items: list[Item]
    total: int
    page: int
    page_size: int


def no_null_characters(value: str) -> str:
    if "\x00" in value:  # PostgreSQL cannot store these
        raise ValueError("Text contains an invalid character")
    return value


def _sensible_date(value: datetime) -> datetime:
    if not 2000 <= value.year <= 2100:
        raise ValueError("Year must be between 2000 and 2100")
    return value.astimezone(UTC)


Text = Annotated[str, AfterValidator(no_null_characters)]
Title = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=200),
    AfterValidator(no_null_characters),
]
# AwareDatetime: a time without a zone is ambiguous, so it is refused.
Deadline = Annotated[AwareDatetime, AfterValidator(_sensible_date)]
