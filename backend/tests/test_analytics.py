from datetime import UTC, date, datetime, timedelta

import pytest

from app.services import analytics_service, task_service
from app.utils.time import day_bounds, utc_now
from tests.test_tasks import create, in_days


def overview(client) -> dict:
    response = client.get("/api/analytics/overview")
    assert response.status_code == 200, response.text
    return response.json()


def test_new_account_has_no_errors_or_missing_keys(asha):
    data = overview(asha)
    assert data["total_tasks"] == data["completion_rate"] == 0
    assert data["pending_by_priority"] == {"low": 0, "medium": 0, "high": 0}
    assert len(data["tasks_by_category"]) == 7
    assert len(data["last_7_days"]) == 7


def test_counts_only_the_users_own_tasks(asha, ravi):
    create(asha, status="completed", category="work")
    create(asha, status="in_progress", priority="high", deadline=in_days(-1))
    create(asha, priority="high")
    asha.post("/api/notes", json={"title": "N"})
    create(ravi, status="completed")

    data = overview(asha)
    assert data["total_tasks"] == 3
    assert (data["completed_tasks"], data["pending_tasks"]) == (1, 2)
    assert (data["in_progress_tasks"], data["overdue_tasks"]) == (1, 1)
    assert data["completion_rate"] == 33
    assert data["total_notes"] == 1
    assert data["pending_by_priority"]["high"] == 2
    assert data["tasks_by_category"]["work"] == 1
    assert (data["last_7_days"][-1]["created"], data["last_7_days"][-1]["completed"]) == (3, 1)


@pytest.mark.parametrize(
    ("timezone", "today", "due_today"),
    # 19:00 UTC on 1 March is already 00:30 on 2 March in India.
    [("UTC", "2027-03-01", 1), ("Asia/Kolkata", "2027-03-02", 0)],
)
def test_days_follow_the_users_time_zone(sign_up, monkeypatch, timezone, today, due_today):
    client = sign_up("Asha", timezone=timezone)
    create(client, deadline="2027-03-01T18:00:00Z")
    now = datetime(2027, 3, 1, 19, 0, tzinfo=UTC)
    monkeypatch.setattr(task_service, "utc_now", lambda: now)
    monkeypatch.setattr("app.utils.time.utc_now", lambda: now)
    data = overview(client)
    assert data["last_7_days"][-1]["date"] == today
    assert data["due_today_tasks"] == due_today
    assert data["overdue_tasks"] == 1


def test_a_day_is_23_hours_when_the_clocks_change():
    start, end = day_bounds(date(2027, 3, 14), "America/New_York")
    assert end - start == timedelta(hours=23)
    assert analytics_service.CHART_DAYS == 7
    assert utc_now().tzinfo is UTC
