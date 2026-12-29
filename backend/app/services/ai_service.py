"""The AI features: limits, choosing what data to send, and saving results.

Each feature follows the same steps: load the user's own data, release the database
connection, call Gemini, then log the outcome.
"""

import logging
import time
import uuid
from collections.abc import Generator, Iterator
from contextlib import contextmanager
from datetime import datetime
from zoneinfo import ZoneInfo

from google.genai import types
from sqlalchemy import func, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.database.connection import SessionLocal
from app.models import AIInteraction, Note, Task, User
from app.models.enums import AIFeature, AIStatus, TaskStatus
from app.schemas.ai import (
    AssistantOut,
    AssistantReply,
    AssistantRequest,
    CategorySuggestion,
    PriorityAdvice,
    PriorityOut,
    ReferencedTask,
    SummarizeRequest,
    Summary,
    TaskDraft,
    TaskSource,
)
from app.services import gemini, prompts
from app.services.analytics_service import get_overview
from app.services.note_service import get_note
from app.services.task_service import PRIORITY_RANK, get_task
from app.utils.time import local_today, start_of_day, utc_now

logger = logging.getLogger("taskmind")

MAX_PENDING_TASKS = 50
MAX_COMPLETED_TASKS = 10
MAX_DESCRIPTION_CHARS = 300
MAX_HISTORY_CHARS = 4000  # per earlier message


# --- Limits and logging --------------------------------------------------------------


def _check_daily_limit(db: Session, user: User) -> None:
    limit = get_settings().ai_daily_limit
    used = db.scalar(
        select(func.count())
        .select_from(AIInteraction)
        .where(
            AIInteraction.user_id == user.id,
            AIInteraction.created_at >= start_of_day(local_today(user.timezone), user.timezone),
        )
    )
    if used >= limit:
        raise AppError(
            429, "ai_daily_limit", f"You have used today's {limit} AI requests. Try again tomorrow."
        )


def _log(
    user_id: uuid.UUID,
    feature: AIFeature,
    started: float,
    error_code: str | None,
    task_id: uuid.UUID | None = None,
    note_id: uuid.UUID | None = None,
) -> None:
    """Uses its own session, because a stream outlives the request's one."""
    try:
        with SessionLocal() as db:
            # The task or note may have been deleted while Gemini was answering.
            if task_id and db.get(Task, task_id) is None:
                task_id = None
            if note_id and db.get(Note, note_id) is None:
                note_id = None
            db.add(
                AIInteraction(
                    user_id=user_id,
                    task_id=task_id,
                    note_id=note_id,
                    feature=feature,
                    model=get_settings().gemini_model,
                    status=AIStatus.ERROR if error_code else AIStatus.SUCCESS,
                    error_code=error_code,
                    latency_ms=round((time.monotonic() - started) * 1000),
                )
            )
            db.commit()
    except SQLAlchemyError:
        # A logging problem should not take away an answer the user is waiting for.
        logger.exception("Could not log an AI request")


@contextmanager
def _logged(
    user: User,
    feature: AIFeature,
    task_id: uuid.UUID | None = None,
    note_id: uuid.UUID | None = None,
) -> Iterator[None]:
    started = time.monotonic()
    error_code: str | None = "interrupted"  # stays if the client leaves mid-stream
    try:
        yield
        error_code = None
    except AppError as exc:
        error_code = exc.code
        raise
    finally:
        # No key means nothing was sent to Gemini, so it should not use up the limit.
        if error_code != "ai_not_configured":
            _log(user.id, feature, started, error_code, task_id, note_id)


# --- Summaries -----------------------------------------------------------------------


def summarize_text(kind: str, title: str, body: str) -> Summary:
    content = gemini.as_data(kind, {"title": title, "text": body})
    return gemini.generate_json(prompts.SUMMARIZE, content, Summary)


def summarize(db: Session, user: User, data: SummarizeRequest) -> Summary:
    if data.task_id:
        model, kind, item = Task, "task", get_task(db, user, data.task_id)
        body_column, body = Task.description, item.description
    else:
        model, kind, item = Note, "note", get_note(db, user, data.note_id)
        body_column, body = Note.content, item.content
    item_id, title = item.id, item.title
    _check_daily_limit(db, user)
    db.commit()  # give the connection back while we wait for Gemini

    with _logged(user, AIFeature.SUMMARIZE, task_id=data.task_id, note_id=data.note_id):
        summary = summarize_text(kind, title, body)

    # Save only if the text is still what we summarized. updated_at keeps its value,
    # because the user did not edit anything.
    db.execute(
        update(model)
        .where(model.id == item_id, model.title == title, body_column == body)
        .values(ai_summary=summary.model_dump(), updated_at=model.updated_at)
        .execution_options(synchronize_session=False)
    )
    db.commit()
    return summary


# --- Suggestions: returned to the user, who decides whether to save them --------------


def _task_or_draft(db: Session, user: User, data: TaskSource) -> Task | TaskDraft:
    return get_task(db, user, data.task_id) if data.task_id else data.draft


def categorize_text(title: str, description: str) -> CategorySuggestion:
    content = gemini.as_data("task", {"title": title, "description": description})
    return gemini.generate_json(prompts.CATEGORIZE, content, CategorySuggestion)


def categorize(db: Session, user: User, data: TaskSource) -> CategorySuggestion:
    task = _task_or_draft(db, user, data)
    _check_daily_limit(db, user)
    db.commit()
    with _logged(user, AIFeature.CATEGORIZE, task_id=data.task_id):
        return categorize_text(task.title, task.description)


def describe_time_left(deadline: datetime, now: datetime) -> str:
    """Done in code because language models are unreliable at date arithmetic."""
    seconds = (deadline - now).total_seconds()
    hours = int(abs(seconds) // 3600)
    # Days are rounded, so a deadline 2 days and 23 hours away counts as 3 days.
    amount = f"{round(abs(seconds) / 86_400)} days" if hours >= 48 else f"{hours} hours"
    if hours == 0:
        amount = "less than an hour"
    return f"overdue by {amount}" if seconds < 0 else f"{amount} left"


def prioritize_task(task: Task | TaskDraft) -> PriorityOut:
    facts = {
        "title": task.title,
        "description": task.description or None,
        "time_until_deadline": (
            describe_time_left(task.deadline, utc_now()) if task.deadline else None
        ),
        "estimated_minutes": task.estimated_minutes,
        "importance_1_to_5": task.importance,
    }
    labels = {
        "description": "description",
        "time_until_deadline": "deadline",
        "estimated_minutes": "estimated effort",
        "importance_1_to_5": "importance",
    }
    missing = [label for field, label in labels.items() if facts[field] is None]
    known = {field: value for field, value in facts.items() if value is not None}

    content = gemini.as_data("task", {**known, "not_provided": missing})
    advice = gemini.generate_json(prompts.PRIORITIZE, content, PriorityAdvice)
    return PriorityOut(**advice.model_dump(), missing_information=missing)


def prioritize(db: Session, user: User, data: TaskSource) -> PriorityOut:
    task = _task_or_draft(db, user, data)
    _check_daily_limit(db, user)
    db.commit()
    with _logged(user, AIFeature.PRIORITIZE, task_id=data.task_id):
        return prioritize_task(task)


# --- Assistant -----------------------------------------------------------------------


def _task_facts(ref: str, task: Task, user: User, now: datetime) -> dict:
    facts = {
        "ref": ref,
        "title": task.title,
        "description": task.description[:MAX_DESCRIPTION_CHARS],
        "status": task.status,
        "priority": task.priority,
        "category": task.category,
        "importance_1_to_5": task.importance,
        "estimated_minutes": task.estimated_minutes,
    }
    if task.completed_at:
        facts["completed"] = f"{task.completed_at.astimezone(ZoneInfo(user.timezone)):%a %d %b %Y}"
    elif task.deadline:
        facts["deadline"] = f"{task.deadline.astimezone(ZoneInfo(user.timezone)):%a %d %b %Y %H:%M}"
        facts["time_until_deadline"] = describe_time_left(task.deadline, now)
    return {key: value for key, value in facts.items() if value not in (None, "")}


def _assistant_context(
    db: Session, user: User, data: AssistantRequest
) -> tuple[list[types.Content], dict[str, Task]]:
    """Everything the assistant may know. Every query here is limited to this user."""
    now = utc_now()
    pending = db.scalars(
        select(Task)
        .where(Task.user_id == user.id, Task.status != TaskStatus.COMPLETED)
        .order_by(Task.deadline.asc().nulls_last(), PRIORITY_RANK.desc(), Task.id)
        .limit(MAX_PENDING_TASKS)
    ).all()
    completed = db.scalars(
        select(Task)
        .where(Task.user_id == user.id, Task.status == TaskStatus.COMPLETED)
        .order_by(Task.completed_at.desc(), Task.id)
        .limit(MAX_COMPLETED_TASKS)
    ).all()
    overview = get_overview(db, user)

    # Short refs are easier for the model than UUIDs, and we can check them afterwards.
    refs = {f"T{n}": task for n, task in enumerate([*pending, *completed], start=1)}
    facts = {
        "now": f"{now.astimezone(ZoneInfo(user.timezone)):%A %d %B %Y, %H:%M}",
        "pending_tasks": overview.pending_tasks,
        "overdue_tasks": overview.overdue_tasks,
        "due_today": overview.due_today_tasks,
        "completed_tasks": overview.completed_tasks,
        "pending_tasks_not_shown": overview.pending_tasks - len(pending),
        "completed_tasks_not_shown": overview.completed_tasks - len(completed),
    }
    tasks = [_task_facts(ref, task, user, now) for ref, task in refs.items()]
    question = "\n".join(
        [
            gemini.as_data("facts", facts),
            gemini.as_data("tasks", tasks),
            f"The user asks: {data.message}",
        ]
    )

    roles = {"user": "user", "assistant": "model"}
    turns = [(roles[turn.role], turn.content[:MAX_HISTORY_CHARS]) for turn in data.history]
    contents = [
        types.Content(role=role, parts=[types.Part(text=text)])
        for role, text in [*turns, ("user", question)]
    ]
    return contents, refs


def ask_assistant(db: Session, user: User, data: AssistantRequest) -> AssistantOut:
    _check_daily_limit(db, user)
    contents, refs = _assistant_context(db, user, data)
    db.commit()
    with _logged(user, AIFeature.ASSISTANT):
        reply = gemini.generate_json(prompts.ASSISTANT_JSON, contents, AssistantReply)

    # Ignore any ref we did not send, and repeats. dict.fromkeys keeps the order.
    chosen = [refs[ref] for ref in dict.fromkeys(reply.task_refs) if ref in refs]
    return AssistantOut(
        answer=reply.answer,
        tasks=[ReferencedTask(id=task.id, title=task.title) for task in chosen],
    )


def stream_assistant(db: Session, user: User, data: AssistantRequest) -> Generator[str | None]:
    _check_daily_limit(db, user)
    contents, _ = _assistant_context(db, user, data)
    db.commit()

    def pieces() -> Generator[str | None]:
        with _logged(user, AIFeature.ASSISTANT):
            yield from gemini.stream_text(prompts.ASSISTANT_STREAM, contents)

    return pieces()
