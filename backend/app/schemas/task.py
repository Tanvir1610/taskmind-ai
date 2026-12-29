import uuid
from datetime import datetime
from enum import StrEnum

from pydantic import Field, computed_field

from app.models.enums import Category, CategorySource, Priority, TaskStatus
from app.schemas.ai import Summary
from app.schemas.common import Deadline, RequestModel, ResponseModel, Text, Title
from app.utils.time import utc_now


class TaskWrite(RequestModel):
    """Used to create and to replace a task. PUT replaces: anything left out is reset."""

    title: Title
    description: Text = Field(default="", max_length=5000)
    status: TaskStatus = TaskStatus.TODO
    priority: Priority = Priority.MEDIUM
    category: Category = Category.OTHER
    category_source: CategorySource = CategorySource.USER
    deadline: Deadline | None = None
    estimated_minutes: int | None = Field(default=None, gt=0, le=100_000)
    importance: int | None = Field(default=None, ge=1, le=5)


class TaskStatusUpdate(RequestModel):
    status: TaskStatus


class TaskOut(ResponseModel):
    id: uuid.UUID
    title: str
    description: str
    status: TaskStatus
    priority: Priority
    category: Category
    category_source: CategorySource
    deadline: datetime | None
    estimated_minutes: int | None
    importance: int | None
    ai_summary: Summary | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def is_overdue(self) -> bool:
        return (
            self.status != TaskStatus.COMPLETED
            and self.deadline is not None
            and self.deadline < utc_now()
        )


class TaskSort(StrEnum):
    CREATED = "created_at"
    UPDATED = "updated_at"
    DEADLINE = "deadline"
    PRIORITY = "priority"
    TITLE = "title"


class SortOrder(StrEnum):
    ASC = "asc"
    DESC = "desc"


class TaskFilters(RequestModel):
    search: Text | None = Field(default=None, max_length=200)
    status: TaskStatus | None = None
    priority: Priority | None = None
    category: Category | None = None
    overdue: bool | None = None
    sort: TaskSort = TaskSort.CREATED
    order: SortOrder = SortOrder.DESC
    page: int = Field(default=1, ge=1, le=100_000)
    page_size: int = Field(default=20, ge=1, le=100)
