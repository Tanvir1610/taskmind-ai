import uuid
from typing import Annotated

from fastapi import APIRouter, Query, status

from app.core.security import CurrentUser, DbSession
from app.models import Task
from app.schemas.common import Page
from app.schemas.task import TaskFilters, TaskOut, TaskStatusUpdate, TaskWrite
from app.services import task_service

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("")
def list_tasks(
    filters: Annotated[TaskFilters, Query()], user: CurrentUser, db: DbSession
) -> Page[TaskOut]:
    return task_service.list_tasks(db, user, filters)


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(data: TaskWrite, user: CurrentUser, db: DbSession) -> Task:
    return task_service.create_task(db, user, data)


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: uuid.UUID, user: CurrentUser, db: DbSession) -> Task:
    return task_service.get_task(db, user, task_id)


@router.put("/{task_id}", response_model=TaskOut)
def replace_task(task_id: uuid.UUID, data: TaskWrite, user: CurrentUser, db: DbSession) -> Task:
    return task_service.replace_task(db, user, task_id, data)


@router.patch("/{task_id}/status", response_model=TaskOut)
def change_status(
    task_id: uuid.UUID, data: TaskStatusUpdate, user: CurrentUser, db: DbSession
) -> Task:
    return task_service.change_status(db, user, task_id, data.status)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    task_service.delete_task(db, user, task_id)
