"""Check the deployed app from the outside, the way a visitor's browser would use it.

Run from backend/:
    python -m scripts.check_live https://YOUR-API.onrender.com https://YOUR-APP.vercel.app

Creates two temporary accounts and deletes them at the end. Uses about 6 Gemini requests.
"""

import argparse
import re
import secrets
import time
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import httpx2

results: list[bool] = []


def in_days(days: int) -> str:
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def check(name: str, test: Callable[[], object]) -> object:
    """Run one check, print the outcome, and carry on even if it fails."""
    try:
        value = test()
        results.append(True)
        print(f"PASS  {name}")
        return value
    except Exception as exc:
        results.append(False)
        print(f"FAIL  {name}\n      {type(exc).__name__}: {str(exc)[:300]}")
        return None


def expect(response: httpx2.Response, status: int) -> httpx2.Response:
    assert response.status_code == status, (
        f"expected {status}, got {response.status_code}: {response.text[:200]}"
    )
    return response


class Account:
    def __init__(self, api: str, name: str) -> None:
        self.password = secrets.token_urlsafe(16)
        self.email = f"live-check-{secrets.token_hex(8)}@example.com"
        self.http = httpx2.Client(base_url=api, timeout=90)
        body = {"name": name, "email": self.email, "password": self.password}
        token = expect(self.http.post("/auth/register", json=body), 201).json()["access_token"]
        self.http.headers["Authorization"] = f"Bearer {token}"

    def delete(self) -> None:
        body = {"password": self.password}
        expect(self.http.request("DELETE", "/auth/me", json=body), 204)


def check_server(api: str, app: str) -> bool:
    def ready():
        # Generous: a sleeping free server needs about a minute.
        expect(httpx2.get(f"{api}/health/ready", timeout=150), 200)

    def cors():
        ours = httpx2.get(f"{api}/health", headers={"Origin": app}, timeout=30)
        allowed = ours.headers.get("access-control-allow-origin")
        assert allowed == app, f"set CORS_ORIGINS on Render to {app} (it now allows: {allowed})"
        other = httpx2.get(f"{api}/health", headers={"Origin": "https://evil.example"}, timeout=30)
        assert "access-control-allow-origin" not in other.headers, "other sites are allowed too"

    before = len(results)
    check("Server is up and connected to the database", ready)
    if not results[before]:
        return False
    check("Only your frontend may call the API from a browser", cors)
    return True


def check_frontend(api: str, app: str) -> None:
    def pages():
        for path in ("/", "/app/tasks"):  # the second one needs the rewrite in vercel.json
            page = expect(httpx2.get(app + path, timeout=30, follow_redirects=True), 200)
            assert '<div id="root">' in page.text, f"{path} is not our page"

    def api_address():
        page = httpx2.get(app, timeout=30, follow_redirects=True).text
        script = re.search(r'src="(/assets/[^"]+\.js)"', page)
        assert script, "no script found in the page"
        code = expect(httpx2.get(app + script[1], timeout=30), 200).text
        host = api.removesuffix("/api")
        assert host in code, f"set VITE_API_URL on Vercel to {host} and redeploy"

    check("Frontend pages load, including direct links", pages)
    check("Frontend was built with your API address", api_address)


def check_features(owner: Account, other: Account) -> str | None:
    http = owner.http

    def tasks():
        body = {
            "title": "Submit GST return",
            "description": "Collect invoices from Priya, match them with the bank statement, "
            "then file on the portal.",
            "deadline": in_days(3),
            "importance": 5,
        }
        task = expect(http.post("/tasks", json=body), 201).json()
        done = expect(http.patch(f"/tasks/{task['id']}/status", json={"status": "completed"}), 200)
        assert done.json()["completed_at"]
        expect(http.patch(f"/tasks/{task['id']}/status", json={"status": "todo"}), 200)
        assert http.get("/tasks", params={"search": "gst"}).json()["total"] == 1
        return task["id"]

    def notes():
        note = expect(http.post("/notes", json={"title": "Temp", "content": "x"}), 201).json()
        expect(http.put(f"/notes/{note['id']}", json={"title": "Changed"}), 200)
        expect(http.delete(f"/notes/{note['id']}"), 204)

    task_id = check("Tasks: create, complete, reopen, search", tasks)
    check("Notes: create, edit, delete", notes)

    def analytics():
        overview = expect(http.get("/analytics/overview"), 200).json()
        assert overview["total_tasks"] == 1, overview

    def isolation():
        expect(other.http.get(f"/tasks/{task_id}"), 404)
        expect(httpx2.get(str(http.base_url) + "tasks", timeout=30), 401)

    check("Analytics", analytics)
    check("Other users and logged-out visitors cannot see the task", isolation)
    return task_id


def check_ai(owner: Account, task_id: str) -> None:
    http = owner.http

    def ask(path: str, body: dict) -> Callable[[], None]:
        def run():
            answer = expect(http.post(f"/ai/{path}", json=body), 200).json()
            print(f"      Gemini: {str(answer)[:400]}")

        return run

    def priorities():
        # The same task with a near and a far deadline. Read both: the far one should not
        # simply repeat "high" because the importance is 5.
        ask("prioritize", task)()
        far = {"title": "Submit GST return", "importance": 5, "deadline": in_days(200)}
        ask("prioritize", {"draft": far})()

    def assistant():
        # A second task, so that there is something to choose between.
        shoes = {"title": "Buy running shoes", "importance": 2, "deadline": in_days(20)}
        expect(http.post("/tasks", json=shoes), 201)
        ask("assistant", {"message": "What should I work on today?"})()

    def stream():
        arrivals = []
        body = {"message": "Explain in about 100 words what I should work on and why."}
        with http.stream("POST", "/ai/stream", json=body) as response:
            assert response.status_code == 200, response.read()[:200]
            events = [line for line in _timed(response.iter_lines(), arrivals) if line]
        assert "event: done" in events, f"stream did not finish: {events[-2:]}"
        print(f"      {len(arrivals)} lines over {arrivals[-1] - arrivals[0]:.1f} seconds")

    task = {"task_id": task_id}
    check("AI summary", ask("summarize", task))
    check("AI category", ask("categorize", task))
    check("AI priority", priorities)
    check("AI assistant", assistant)
    check("AI streaming", stream)


def _timed(lines, arrivals: list[float]):
    for line in lines:
        arrivals.append(time.monotonic())
        yield line


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("api", help="for example https://taskmind-api.onrender.com")
    parser.add_argument("app", help="for example https://taskmind-ai.vercel.app")
    args = parser.parse_args()
    app = args.app.rstrip("/")
    api = args.api.rstrip("/").removesuffix("/docs").removesuffix("/api") + "/api"

    print("Waking the server. This can take a minute.\n")
    if check_server(api, app):
        accounts: list[Account] = []
        try:
            check("Registration", lambda: accounts.append(Account(api, "Live check")))
            check("Second registration", lambda: accounts.append(Account(api, "Second user")))
            if len(accounts) == 2:
                task_id = check_features(*accounts)
                if task_id:
                    check_ai(accounts[0], task_id)
        finally:
            for account in accounts:
                check(f"Delete temporary account {account.email}", account.delete)
    check_frontend(api, app)

    print(f"\n{sum(results)} of {len(results)} checks passed.")
    raise SystemExit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
