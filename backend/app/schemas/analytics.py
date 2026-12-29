from datetime import date

from pydantic import BaseModel

from app.models.enums import Category, Priority


class DayActivity(BaseModel):
    date: date
    created: int
    completed: int


class AnalyticsOverview(BaseModel):
    total_tasks: int
    completed_tasks: int
    pending_tasks: int  # to do + in progress; includes overdue ones
    in_progress_tasks: int
    overdue_tasks: int
    due_today_tasks: int
    completion_rate: int  # whole percent
    total_notes: int
    pending_by_priority: dict[Priority, int]
    tasks_by_category: dict[Category, int]
    last_7_days: list[DayActivity]  # days in the user's own time zone, oldest first
