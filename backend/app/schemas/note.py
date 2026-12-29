import uuid
from datetime import datetime

from pydantic import Field

from app.schemas.ai import Summary
from app.schemas.common import RequestModel, ResponseModel, Text, Title


class NoteWrite(RequestModel):
    title: Title
    content: Text = Field(default="", max_length=20_000)


class NoteOut(ResponseModel):
    id: uuid.UUID
    title: str
    content: str
    ai_summary: Summary | None
    created_at: datetime
    updated_at: datetime


class NoteFilters(RequestModel):
    search: Text | None = Field(default=None, max_length=200)
    page: int = Field(default=1, ge=1, le=100_000)
    page_size: int = Field(default=20, ge=1, le=100)
