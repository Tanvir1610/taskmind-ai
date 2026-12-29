"""Time zone helpers. Times are stored in UTC; "today" depends on where the user is."""

from datetime import UTC, date, datetime, time, timedelta
from functools import lru_cache
from zoneinfo import ZoneInfo, available_timezones


@lru_cache
def _known_timezones() -> frozenset[str]:
    return frozenset(available_timezones())


def is_valid_timezone(name: str) -> bool:
    return name in _known_timezones()


def utc_now() -> datetime:
    return datetime.now(UTC)


def local_today(timezone: str) -> date:
    return utc_now().astimezone(ZoneInfo(timezone)).date()


def start_of_day(day: date, timezone: str) -> datetime:
    return datetime.combine(day, time.min, tzinfo=ZoneInfo(timezone)).astimezone(UTC)


def day_bounds(day: date, timezone: str) -> tuple[datetime, datetime]:
    """UTC start (inclusive) and end (exclusive) of a day in the user's time zone."""
    return start_of_day(day, timezone), start_of_day(day + timedelta(days=1), timezone)
