from datetime import timedelta

import pytest
from sqlalchemy import update

from app.models import Task
from app.utils.time import utc_now


def in_days(days: float) -> str:
    return (utc_now() + timedelta(days=days)).isoformat()


def create(client, title="Task", **fields) -> dict:
    response = client.post("/api/tasks", json={"title": title, **fields})
    assert response.status_code == 201, response.text
    return response.json()


def titles(client, **params) -> list[str]:
    response = client.get("/api/tasks", params=params)
    assert response.status_code == 200, response.text
    return [task["title"] for task in response.json()["items"]]


def test_create_read_replace_delete(asha):
    task = create(asha, "  Write report  ", priority="high", importance=4, estimated_minutes=90)
    url = f"/api/tasks/{task['id']}"
    assert task["title"] == "Write report"
    assert (task["status"], task["category"], task["is_overdue"]) == ("todo", "other", False)
    assert asha.get(url).json() == task

    replaced = asha.put(url, json={"title": "Final report", "deadline": in_days(1)}).json()
    assert replaced["title"] == "Final report"
    assert replaced["importance"] is None  # PUT replaces the whole task
    assert replaced["priority"] == "medium"
    assert replaced["created_at"] == task["created_at"]
    assert replaced["updated_at"] > task["updated_at"]

    assert asha.delete(url).status_code == 204
    assert asha.get(url).status_code == 404
    assert asha.delete(url).status_code == 404


@pytest.mark.parametrize(
    "fields",
    [
        {"title": "  "},
        {"title": "x" * 201},
        {"title": None},
        {"title": "null\x00byte"},
        {"description": "x" * 5001},
        {"description": "null\x00byte"},
        {"status": "paused"},
        {"priority": "urgent"},
        {"category": "gardening"},
        {"importance": 0},
        {"importance": 6},
        {"estimated_minutes": 0},
        {"estimated_minutes": 10**12},
        {"deadline": "tomorrow"},
        {"deadline": "2027-01-01T10:00:00"},  # no time zone
        {"deadline": "9999-12-31T23:59:59-12:00"},
        {"user_id": "someone-else"},
        {"completed_at": "2027-01-01T10:00:00Z"},
    ],
)
def test_validation(asha, fields):
    response = asha.post("/api/tasks", json={"title": "Task", **fields})
    assert response.status_code == 422
    assert response.json()["error"]["details"][0]["field"] in fields


def test_status_changes_keep_completed_at_correct(asha):
    task = create(asha)
    url = f"/api/tasks/{task['id']}/status"

    done = asha.patch(url, json={"status": "completed"}).json()
    assert done["completed_at"] is not None
    again = asha.patch(url, json={"status": "completed"}).json()
    assert again["completed_at"] == done["completed_at"]  # the first time counts
    reopened = asha.patch(url, json={"status": "in_progress"}).json()
    assert reopened["completed_at"] is None
    assert create(asha, status="completed")["completed_at"] is not None


def test_overdue(asha):
    create(asha, "late", deadline=in_days(-1))
    create(asha, "late but done", deadline=in_days(-1), status="completed")
    create(asha, "future", deadline=in_days(1))
    create(asha, "no deadline")
    assert titles(asha, overdue=True) == ["late"]
    assert set(titles(asha, overdue=False)) == {"late but done", "future", "no deadline"}


def test_search_treats_wildcards_as_text(asha):
    create(asha, "Pay 50% deposit")
    create(asha, "Pay 500 rupees")
    create(asha, "Groceries", description="and PAY the milkman")
    assert titles(asha, search="50%") == ["Pay 50% deposit"]
    assert len(titles(asha, search="pay")) == 3
    assert titles(asha, search="a_y") == []
    assert len(titles(asha, search="  ")) == 3


def test_filters_combine(asha):
    create(asha, "a", priority="high", category="work")
    create(asha, "b", priority="high", category="health")
    create(asha, "c", priority="low", category="work", status="in_progress")
    assert titles(asha, priority="high", category="work") == ["a"]
    assert titles(asha, status="in_progress") == ["c"]


def test_sorting(asha):
    create(asha, "banana", priority="low", deadline=in_days(2))
    create(asha, "Apple", priority="high")
    create(asha, "cherry", priority="medium", deadline=in_days(1))
    assert titles(asha) == ["cherry", "Apple", "banana"]  # newest first
    assert titles(asha, sort="title", order="asc") == ["Apple", "banana", "cherry"]
    assert titles(asha, sort="priority") == ["Apple", "cherry", "banana"]
    # No deadline goes last in both directions.
    assert titles(asha, sort="deadline", order="asc") == ["cherry", "banana", "Apple"]
    assert titles(asha, sort="deadline", order="desc") == ["banana", "cherry", "Apple"]


def test_pagination_shows_each_task_once(asha):
    for n in range(5):
        create(asha, f"t{n}")
    pages = [titles(asha, sort="priority", page=n, page_size=2) for n in (1, 2, 3, 4)]
    assert [len(page) for page in pages] == [2, 2, 1, 0]
    assert len(set(sum(pages, []))) == 5
    assert asha.get("/api/tasks", params={"page_size": 2}).json()["total"] == 5


@pytest.mark.parametrize(
    "params", [{"page": 0}, {"page_size": 101}, {"sort": "user_id"}, {"colour": "red"}]
)
def test_bad_list_parameters(asha, params):
    assert asha.get("/api/tasks", params=params).status_code == 422


def test_other_users_tasks_are_invisible(asha, ravi):
    task = create(asha, "private", description="secret")
    url = f"/api/tasks/{task['id']}"
    assert titles(ravi) == []
    assert titles(ravi, search="secret") == []
    attempts = [
        ravi.get(url),
        ravi.put(url, json={"title": "hacked"}),
        ravi.patch(f"{url}/status", json={"status": "completed"}),
        ravi.delete(url),
    ]
    assert [response.status_code for response in attempts] == [404] * 4
    assert asha.get(url).json() == task


def test_ai_summary_is_cleared_only_when_the_text_changes(asha, db):
    task = create(asha, "Report", description="Old text")
    summary = {"summary": "S", "objective": None, "action_items": []}
    db.execute(update(Task).values(ai_summary=summary))
    db.commit()
    url = f"/api/tasks/{task['id']}"
    same_text = {"title": "Report", "description": "Old text", "priority": "high"}
    assert asha.put(url, json=same_text).json()["ai_summary"] == summary
    new_text = {**same_text, "description": "New text"}
    assert asha.put(url, json=new_text).json()["ai_summary"] is None
