import uuid

from sqlalchemy import ColumnElement, and_, case, func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import not_found
from app.models import Task, User
from app.models.enums import Priority, TaskStatus
from app.schemas.common import Page
from app.schemas.task import SortOrder, TaskFilters, TaskOut, TaskSort, TaskWrite
from app.utils.time import utc_now

# Alphabetical order would put "high" before "low" before "medium".
PRIORITY_RANK = case({Priority.LOW: 1, Priority.MEDIUM: 2, Priority.HIGH: 3}, value=Task.priority)

SORT_COLUMNS = {
    TaskSort.CREATED: Task.created_at,
    TaskSort.UPDATED: Task.updated_at,
    TaskSort.DEADLINE: Task.deadline,
    TaskSort.PRIORITY: PRIORITY_RANK,
    TaskSort.TITLE: func.lower(Task.title),
}


def is_overdue() -> ColumnElement[bool]:
    """The one SQL definition of overdue, shared by filters, analytics and AI."""
    return and_(Task.status != TaskStatus.COMPLETED, Task.deadline < utc_now())


def get_task(db: Session, user: User, task_id: uuid.UUID) -> Task:
    # Ownership is part of the query itself, so another user's task is simply not found.
    task = db.scalar(select(Task).where(Task.id == task_id, Task.user_id == user.id))
    if task is None:
        raise not_found("Task")
    return task


def list_tasks(db: Session, user: User, filters: TaskFilters) -> Page[TaskOut]:
    conditions = [Task.user_id == user.id]
    if filters.search and (term := filters.search.strip()):
        # autoescape: a search for "50%" looks for a percent sign, not a wildcard.
        conditions.append(
            or_(
                Task.title.icontains(term, autoescape=True),
                Task.description.icontains(term, autoescape=True),
            )
        )
    if filters.status:
        conditions.append(Task.status == filters.status)
    if filters.priority:
        conditions.append(Task.priority == filters.priority)
    if filters.category:
        conditions.append(Task.category == filters.category)
    if filters.overdue is not None:
        # coalesce: tasks without a deadline compare as NULL, which must count as "no".
        overdue = func.coalesce(is_overdue(), False)
        conditions.append(overdue if filters.overdue else ~overdue)

    column = SORT_COLUMNS[filters.sort]
    direction = column.asc() if filters.order == SortOrder.ASC else column.desc()
    total = db.scalar(select(func.count()).select_from(Task).where(*conditions))
    tasks = db.scalars(
        select(Task)
        .where(*conditions)
        # id breaks ties, so an item never appears on two pages.
        .order_by(direction.nulls_last(), Task.id)
        .offset((filters.page - 1) * filters.page_size)
        .limit(filters.page_size)
    )
    return Page[TaskOut](
        items=[TaskOut.model_validate(task) for task in tasks],
        total=total,
        page=filters.page,
        page_size=filters.page_size,
    )


def _set_status(task: Task, status: TaskStatus) -> None:
    """Keeps completed_at in step with status; the database rejects a mismatch."""
    if status == TaskStatus.COMPLETED:
        task.completed_at = task.completed_at or utc_now()
    else:
        task.completed_at = None
    task.status = status


def _apply(task: Task, data: TaskWrite) -> None:
    if (task.title, task.description) != (data.title, data.description):
        task.ai_summary = None  # it described the old text
    for field, value in data.model_dump(exclude={"status"}).items():
        setattr(task, field, value)
    _set_status(task, data.status)


def create_task(db: Session, user: User, data: TaskWrite) -> Task:
    task = Task(user_id=user.id)
    _apply(task, data)
    db.add(task)
    db.commit()
    return task


def replace_task(db: Session, user: User, task_id: uuid.UUID, data: TaskWrite) -> Task:
    task = get_task(db, user, task_id)
    _apply(task, data)
    db.commit()
    return task


def change_status(db: Session, user: User, task_id: uuid.UUID, status: TaskStatus) -> Task:
    task = get_task(db, user, task_id)
    _set_status(task, status)
    db.commit()
    return task


def delete_task(db: Session, user: User, task_id: uuid.UUID) -> None:
    db.delete(get_task(db, user, task_id))
    db.commit()
