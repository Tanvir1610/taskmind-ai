import uuid
from datetime import timedelta

import jwt
import pytest
from pwdlib import PasswordHash
from sqlalchemy import func, select, update

from app.core.config import get_settings
from app.models import Note, Task, User
from app.utils.time import utc_now
from tests.conftest import PASSWORD

REGISTER = {"name": "Asha", "email": "asha@example.com", "password": PASSWORD}


def login(client, email="asha@example.com", password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_register_then_use_the_token(client):
    response = client.post("/api/auth/register", json={**REGISTER, "timezone": "Asia/Calcutta"})
    assert response.status_code == 201
    body = response.json()
    assert "password" not in response.text
    client.headers["Authorization"] = f"Bearer {body['access_token']}"
    assert client.get("/api/auth/me").json() == body["user"]
    assert body["user"]["timezone"] == "Asia/Calcutta"


def test_password_is_stored_as_a_salted_hash(db, sign_up):
    sign_up("Asha")
    sign_up("Ravi")  # same password
    hashes = db.scalars(select(User.password_hash)).all()
    assert all(h.startswith("$argon2id$") for h in hashes)
    assert len(set(hashes)) == 2
    assert PASSWORD not in "".join(hashes)


def test_passwords_hashed_with_older_settings_still_work(db, client, asha):
    old_hash = PasswordHash.recommended().hash("my-older-password")
    db.execute(update(User).values(password_hash=old_hash))
    db.commit()
    assert login(client, password="my-older-password").status_code == 200


def test_email_can_only_be_used_once_in_any_case(client, asha):
    response = client.post("/api/auth/register", json={**REGISTER, "email": "ASHA@example.com"})
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "email_taken"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("name", "   "),
        ("name", "null\x00byte"),
        ("email", "not-an-email"),
        ("password", "short"),
        ("password", "x" * 129),
        ("timezone", "Mars/Base"),
        ("timezone", "../etc/passwd"),
        ("is_admin", True),
    ],
)
def test_register_validation(client, field, value):
    response = client.post("/api/auth/register", json={**REGISTER, field: value})
    assert response.status_code == 422
    assert response.json()["error"]["details"][0]["field"] == field


def test_login(client, asha):
    assert login(client).status_code == 200
    assert login(client, email="Asha@Example.COM").status_code == 200


def test_failed_logins_do_not_reveal_whether_the_email_exists(client, asha):
    wrong_password = login(client, password="wrong-password")
    unknown_email = login(client, email="nobody@example.com")
    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()


PROTECTED = [
    ("GET", "/api/auth/me"),
    ("PATCH", "/api/auth/me"),
    ("DELETE", "/api/auth/me"),
    ("POST", "/api/auth/change-password"),
    ("GET", "/api/tasks"),
    ("POST", "/api/tasks"),
    ("GET", f"/api/tasks/{uuid.uuid4()}"),
    ("PUT", f"/api/tasks/{uuid.uuid4()}"),
    ("PATCH", f"/api/tasks/{uuid.uuid4()}/status"),
    ("DELETE", f"/api/tasks/{uuid.uuid4()}"),
    ("GET", "/api/notes"),
    ("POST", "/api/notes"),
    ("GET", f"/api/notes/{uuid.uuid4()}"),
    ("PUT", f"/api/notes/{uuid.uuid4()}"),
    ("DELETE", f"/api/notes/{uuid.uuid4()}"),
    ("GET", "/api/analytics/overview"),
    ("POST", "/api/ai/summarize"),
    ("POST", "/api/ai/categorize"),
    ("POST", "/api/ai/prioritize"),
    ("POST", "/api/ai/assistant"),
    ("POST", "/api/ai/stream"),
]


@pytest.mark.parametrize(("method", "path"), PROTECTED)
def test_login_is_required(client, method, path):
    response = client.request(method, path, json={})
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def test_the_list_above_covers_every_endpoint(client):
    public = {"/api/health", "/api/health/ready", "/api/auth/register", "/api/auth/login"}
    paths = client.get("/openapi.json").json()["paths"]
    actual = {(m.upper(), p) for p, ops in paths.items() if p not in public for m in ops}
    assert len(actual) == len(PROTECTED)


def test_forged_and_expired_tokens_are_refused(client, asha, db):
    user = db.scalar(select(User))
    secret = get_settings().jwt_secret.get_secret_value()
    good = {"sub": str(user.id), "ver": 0, "exp": utc_now() + timedelta(hours=1)}
    tokens = {
        "invalid_token": [
            "garbage",
            jwt.encode(good, "a-different-secret-that-is-long-enough", "HS256"),
            jwt.encode(good, None, "none"),
            jwt.encode({**good, "sub": "not-a-uuid"}, secret, "HS256"),
            jwt.encode({**good, "sub": str(uuid.uuid4())}, secret, "HS256"),
            jwt.encode({k: v for k, v in good.items() if k != "exp"}, secret, "HS256"),
        ],
        "token_expired": [
            jwt.encode({**good, "exp": utc_now() - timedelta(seconds=1)}, secret, "HS256")
        ],
    }
    for code, group in tokens.items():
        for token in group:
            response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
            assert response.status_code == 401
            assert response.json()["error"]["code"] == code


def test_update_profile_changes_only_what_is_sent(asha):
    response = asha.patch("/api/auth/me", json={"theme": "dark"})
    assert response.status_code == 200
    assert response.json()["theme"] == "dark"
    assert response.json()["name"] == "Asha"


@pytest.mark.parametrize("body", [{"name": None}, {"theme": "pink"}, {"email": "new@example.com"}])
def test_update_profile_validation(asha, body):
    assert asha.patch("/api/auth/me", json=body).status_code == 422


def test_changing_the_password_logs_out_old_sessions(client, asha):
    wrong = {"current_password": "wrong", "new_password": "a-brand-new-password"}
    response = asha.post("/api/auth/change-password", json=wrong)
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "wrong_password"

    right = {**wrong, "current_password": PASSWORD}
    response = asha.post("/api/auth/change-password", json=right)
    assert response.status_code == 200
    assert asha.get("/api/auth/me").status_code == 401  # still using the old token

    asha.headers["Authorization"] = f"Bearer {response.json()['access_token']}"
    assert asha.get("/api/auth/me").status_code == 200
    assert login(client).status_code == 401
    assert login(client, password="a-brand-new-password").status_code == 200


def test_delete_account_needs_the_password_and_removes_the_data(db, asha, ravi):
    for person in (asha, ravi):
        person.post("/api/tasks", json={"title": "T"})
        person.post("/api/notes", json={"title": "N"})

    refused = asha.request("DELETE", "/api/auth/me", json={"password": "wrong"})
    assert refused.status_code == 403
    deleted = asha.request("DELETE", "/api/auth/me", json={"password": PASSWORD})
    assert deleted.status_code == 204
    assert asha.get("/api/auth/me").status_code == 401
    assert db.scalar(select(func.count(Task.id))) == 1
    assert db.scalar(select(func.count(Note.id))) == 1
