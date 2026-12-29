"""Tests run against a real PostgreSQL database, built by the real migrations."""

import os
from pathlib import Path

import pytest
from dotenv import dotenv_values

BACKEND_DIR = Path(__file__).resolve().parents[1]


def _test_database_url() -> str:
    url = os.environ.get("TEST_DATABASE_URL") or dotenv_values(BACKEND_DIR / ".env").get(
        "TEST_DATABASE_URL"
    )
    if not url:
        pytest.exit("Set TEST_DATABASE_URL to a separate, empty PostgreSQL database.", 2)
    # The tests wipe this database, so refuse anything not clearly meant for testing.
    if not url.split("?")[0].endswith("_test"):
        pytest.exit("Refusing to run: the TEST_DATABASE_URL database name must end in _test.", 2)
    return url


# Set before the app is imported, because the engine is created at import time.
os.environ["DATABASE_URL"] = _test_database_url()
os.environ["JWT_SECRET"] = "test-only-secret-that-is-long-enough-to-pass"
os.environ["AI_DAILY_LIMIT"] = "5"
os.environ["CORS_ORIGINS"] = "http://localhost:5173"

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import delete, text  # noqa: E402

from app.database.connection import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402
from app.services import gemini  # noqa: E402
from tests.fake_gemini import FakeGemini  # noqa: E402

PASSWORD = "correct-horse-battery"


@pytest.fixture(scope="session")
def alembic_config() -> Config:
    return Config(BACKEND_DIR / "alembic.ini")


@pytest.fixture(scope="session", autouse=True)
def migrated_database(alembic_config):
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    command.upgrade(alembic_config, "head")
    yield
    engine.dispose()


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session
        session.rollback()
        session.execute(delete(User))  # cascades to everything the user owns
        session.commit()


@pytest.fixture
def client(db) -> TestClient:
    """Not logged in. Depends on db so that its data is cleaned up afterwards."""
    return TestClient(app)


@pytest.fixture
def sign_up(db):
    """Creates an account through the API and returns a client logged in to it."""

    def _sign_up(name: str = "Asha", **extra) -> TestClient:
        client = TestClient(app)
        body = {"name": name, "email": f"{name}@example.com", "password": PASSWORD, **extra}
        response = client.post("/api/auth/register", json=body)
        assert response.status_code == 201, response.text
        client.headers["Authorization"] = f"Bearer {response.json()['access_token']}"
        return client

    return _sign_up


@pytest.fixture
def asha(sign_up) -> TestClient:
    return sign_up("Asha")


@pytest.fixture
def ravi(sign_up) -> TestClient:
    return sign_up("Ravi")


@pytest.fixture
def fake_gemini(monkeypatch):
    server = FakeGemini()
    monkeypatch.setattr(gemini, "get_client", lambda: server.client)
    monkeypatch.setattr(gemini, "RETRY_DELAYS", (0, 0))  # same retries, no waiting
    yield server
    server.close()
