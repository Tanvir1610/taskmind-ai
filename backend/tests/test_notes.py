import pytest


def create(client, title="Note", content="") -> dict:
    response = client.post("/api/notes", json={"title": title, "content": content})
    assert response.status_code == 201
    return response.json()


def test_create_read_replace_delete(asha):
    note = create(asha, "Meeting", "Line one\nLine two 🎉")
    url = f"/api/notes/{note['id']}"
    assert asha.get(url).json() == note
    assert note["content"] == "Line one\nLine two 🎉"

    replaced = asha.put(url, json={"title": "Meeting", "content": "New"}).json()
    assert replaced["content"] == "New"
    assert replaced["updated_at"] > note["updated_at"]

    assert asha.delete(url).status_code == 204
    assert asha.get(url).status_code == 404


def test_most_recently_edited_first_with_search_and_pages(asha):
    first = create(asha, "First", "alpha")
    create(asha, "Second", "beta")
    asha.put(f"/api/notes/{first['id']}", json={"title": "First", "content": "alpha 2"})
    page = asha.get("/api/notes", params={"page_size": 1}).json()
    assert ([n["title"] for n in page["items"]], page["total"]) == (["First"], 2)
    found = asha.get("/api/notes", params={"search": "BETA"}).json()
    assert [n["title"] for n in found["items"]] == ["Second"]


@pytest.mark.parametrize(
    "body", [{}, {"title": ""}, {"title": "x", "content": "y" * 20_001}, {"title": "x", "a": 1}]
)
def test_validation(asha, body):
    assert asha.post("/api/notes", json=body).status_code == 422


def test_other_users_notes_are_invisible(asha, ravi):
    note = create(asha, "private")
    url = f"/api/notes/{note['id']}"
    assert ravi.get("/api/notes").json()["total"] == 0
    attempts = [ravi.get(url), ravi.put(url, json={"title": "hacked"}), ravi.delete(url)]
    assert [response.status_code for response in attempts] == [404] * 3
    assert asha.get(url).json() == note
