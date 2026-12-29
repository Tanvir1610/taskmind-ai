"""Settings, health checks, CORS and the shared error format."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.exc import OperationalError

from app.core.config import Settings
from app.database.connection import get_db
from app.main import app, create_app

ORIGIN = "http://localhost:5173"
SECRET = "x" * 40


def make_settings(**values) -> Settings:
    return Settings(_env_file=None, **values)


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_database_url_is_normalised(scheme):
    settings = make_settings(database_url=f"{scheme}://u:p@h/db", jwt_secret=SECRET)
    assert settings.database_url == "postgresql+psycopg://u:p@h/db"


@pytest.mark.parametrize(
    "values",
    [
        {"database_url": "sqlite:///x.db", "jwt_secret": SECRET},
        {"database_url": "postgresql://u:p@h/db", "jwt_secret": "hunter2"},
    ],
)
def test_bad_settings_are_rejected_without_leaking_them(values):
    with pytest.raises(ValidationError) as error:
        make_settings(**values)
    assert "hunter2" not in str(error.value)
    assert "sqlite" not in str(error.value)


def test_cors_origins_are_split_and_cleaned():
    settings = make_settings(
        database_url="postgresql://u:p@h/db",
        jwt_secret=SECRET,
        cors_origins="https://a.app/, https://b.app",
    )
    assert settings.cors_origin_list == ["https://a.app", "https://b.app"]


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_home_leads_to_the_documentation(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.url.path == "/docs"


def test_ready_checks_the_database(client):
    response = client.get("/api/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_ready_returns_503_when_database_is_down(client):
    class BrokenSession:
        def execute(self, *_):
            raise OperationalError("SELECT 1", {}, Exception("secret-host unreachable"))

    app.dependency_overrides[get_db] = BrokenSession
    try:
        response = client.get("/api/health/ready")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "database_unavailable"
    assert "secret-host" not in response.text


def test_unknown_route_uses_error_format(client):
    response = client.get("/api/nope")
    assert response.status_code == 404
    assert response.json() == {"error": {"code": "not_found", "message": "Not Found"}}


def test_cors_allows_only_configured_origins(client):
    allowed = client.get("/api/health", headers={"Origin": ORIGIN})
    blocked = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert allowed.headers["access-control-allow-origin"] == ORIGIN
    assert "access-control-allow-origin" not in blocked.headers


def test_unexpected_errors_hide_details_but_keep_cors_headers():
    test_app: FastAPI = create_app()

    @test_app.get("/boom")
    def boom():
        raise RuntimeError("internal detail")

    response = TestClient(test_app).get("/boom", headers={"Origin": ORIGIN})
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert "internal detail" not in response.text
    assert response.headers["access-control-allow-origin"] == ORIGIN


def test_validation_errors_do_not_echo_input():
    test_app = create_app()

    @test_app.get("/number")
    def number(value: int):
        return value

    response = TestClient(test_app).get("/number", params={"value": "my-password"})
    assert response.status_code == 422
    body = response.json()["error"]
    assert body["code"] == "validation_error"
    assert body["details"][0]["field"] == "value"
    assert "my-password" not in response.text
