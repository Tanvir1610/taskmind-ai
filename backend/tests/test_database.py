"""The migration, and the rules PostgreSQL itself enforces."""

from datetime import UTC, datetime

import pytest
from alembic import command
from sqlalchemy import inspect, select
from sqlalchemy.exc import IntegrityError

from app.database.connection import engine
from app.models import AIInteraction, Note, Task, User


@pytest.fixture
def user(db) -> User:
    user = User(name="Asha", email="asha@example.com", password_hash="not-a-real-hash")
    db.add(user)
    db.commit()
    return user


def test_migration_matches_models(alembic_config):
    command.check(alembic_config)  # raises if a model changed without a migration


def test_migration_can_be_reversed(alembic_config):
    command.downgrade(alembic_config, "base")
    assert set(inspect(engine).get_table_names()) == {"alembic_version"}
    command.upgrade(alembic_config, "head")
    assert set(inspect(engine).get_table_names()) == {
        "alembic_version", "users", "tasks", "notes", "ai_interactions",
    }  # fmt: skip


def test_task_defaults(db, user):
    task = Task(user_id=user.id, title="Write report")
    db.add(task)
    db.commit()
    db.refresh(task)
    assert (task.status, task.priority, task.category) == ("todo", "medium", "other")
    assert task.category_source == "user"
    assert task.deadline is task.importance is task.estimated_minutes is None
    assert task.created_at.tzinfo is not None


@pytest.mark.parametrize(
    ("values", "constraint"),
    [
        ({"status": "paused"}, "status_valid"),
        ({"priority": "urgent"}, "priority_valid"),
        ({"category": "gardening"}, "category_valid"),
        ({"category_source": "robot"}, "category_source_valid"),
        ({"importance": 6}, "importance_range"),
        ({"estimated_minutes": 0}, "estimated_minutes_positive"),
        ({"status": "completed"}, "completed_at_matches"),
        ({"completed_at": datetime.now(UTC)}, "completed_at_matches"),
    ],
)
def test_invalid_tasks_are_rejected(db, user, values, constraint):
    db.add(Task(user_id=user.id, title="Bad", **values))
    with pytest.raises(IntegrityError, match=constraint):
        db.commit()


@pytest.mark.parametrize(
    ("email", "constraint"),
    [("asha@example.com", "uq_users_email"), ("Asha@Example.com", "email_lowercase")],
)
def test_emails_are_unique_and_lowercase(db, user, email, constraint):
    db.add(User(name="Copy", email=email, password_hash="x"))
    with pytest.raises(IntegrityError, match=constraint):
        db.commit()


def test_deleting_a_task_or_note_keeps_the_ai_log(db, user):
    task, note = Task(user_id=user.id, title="T"), Note(user_id=user.id, title="N")
    db.add_all([task, note])
    db.flush()
    log = AIInteraction(
        user_id=user.id, task_id=task.id, note_id=note.id,
        feature="summarize", model="test", status="success", latency_ms=1,
    )  # fmt: skip
    db.add(log)
    db.commit()

    db.delete(task)
    db.delete(note)
    db.commit()
    db.refresh(log)
    assert log.task_id is None
    assert log.note_id is None


def test_deleting_a_user_deletes_only_their_data(db, user):
    other = User(name="Ravi", email="ravi@example.com", password_hash="x")
    db.add(other)
    db.flush()
    for owner in (user, other):
        db.add(Task(user_id=owner.id, title="T"))
        db.add(Note(user_id=owner.id, title="N"))
    db.commit()

    db.delete(user)
    db.commit()
    assert db.scalars(select(Task.user_id)).all() == [other.id]
    assert db.scalars(select(Note.user_id)).all() == [other.id]
