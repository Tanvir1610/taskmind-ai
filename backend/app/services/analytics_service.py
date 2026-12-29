from collections import Counter
from datetime import timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import InstrumentedAttribute, Session

from app.models import Note, Task, User
from app.models.enums import Category, Priority, TaskStatus
from app.schemas.analytics import AnalyticsOverview, DayActivity
from app.services.task_service import is_overdue
from app.utils.time import day_bounds, local_today, start_of_day

CHART_DAYS = 7


def get_overview(db: Session, user: User) -> AnalyticsOverview:
    mine = Task.user_id == user.id
    pending = Task.status != TaskStatus.COMPLETED
    today = local_today(user.timezone)
    day_start, day_end = day_bounds(today, user.timezone)

    # One query, several filtered counts.
    counts = db.execute(
        select(
            func.count().label("total"),
            func.count().filter(~pending).label("completed"),
            func.count().filter(Task.status == TaskStatus.IN_PROGRESS).label("in_progress"),
            func.count().filter(is_overdue()).label("overdue"),
            func.count()
            .filter(pending, Task.deadline >= day_start, Task.deadline < day_end)
            .label("due_today"),
        ).where(mine)
    ).one()
    by_priority = db.execute(
        select(Task.priority, func.count()).where(mine, pending).group_by(Task.priority)
    )
    by_category = db.execute(
        select(Task.category, func.count()).where(mine).group_by(Task.category)
    )
    by_priority = {priority: count for priority, count in by_priority}
    by_category = {category: count for category, count in by_category}

    first_day = today - timedelta(days=CHART_DAYS - 1)
    zone = ZoneInfo(user.timezone)

    def per_day(column: InstrumentedAttribute) -> Counter:
        times = db.scalars(
            select(column).where(mine, column >= start_of_day(first_day, user.timezone))
        )
        return Counter(moment.astimezone(zone).date() for moment in times)

    created, completed = per_day(Task.created_at), per_day(Task.completed_at)
    days = [first_day + timedelta(days=n) for n in range(CHART_DAYS)]

    return AnalyticsOverview(
        total_tasks=counts.total,
        completed_tasks=counts.completed,
        pending_tasks=counts.total - counts.completed,
        in_progress_tasks=counts.in_progress,
        overdue_tasks=counts.overdue,
        due_today_tasks=counts.due_today,
        completion_rate=round(100 * counts.completed / counts.total) if counts.total else 0,
        total_notes=db.scalar(
            select(func.count()).select_from(Note).where(Note.user_id == user.id)
        ),
        pending_by_priority={p: by_priority.get(p, 0) for p in Priority},
        tasks_by_category={c: by_category.get(c, 0) for c in Category},
        last_7_days=[
            DayActivity(date=day, created=created[day], completed=completed[day]) for day in days
        ],
    )
