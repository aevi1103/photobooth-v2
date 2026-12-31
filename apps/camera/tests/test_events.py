import io
import json

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from booth.api import create_app
from booth.camera import SimulatedCamera
from booth.db import Database
from booth.service import Booth
from booth.store import PhotoStore

from .test_store import ID, small_jpeg

OTHER = "1b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a22"
WEDDING = {"title": "Ana & Ben", "date": "2027-01-10", "details": "Garden", "image": None}


def client_for(booth: Booth) -> TestClient:
    return TestClient(create_app(booth), base_url="http://localhost")


@pytest.fixture
def booth(store):
    booth = Booth(SimulatedCamera((600, 400)), store)
    booth.idle_check()
    return booth


@pytest.fixture
def client(booth):
    return client_for(booth)


def add(client, **changes) -> str:
    response = client.post("/events", json={**WEDDING, **changes})
    assert response.status_code == 200
    return response.json()["id"]


def use(client, id: str):
    assert client.put(f"/events/{id}/current").status_code == 200


def picture(client) -> str:
    out = io.BytesIO()
    Image.new("RGB", (300, 200)).save(out, "PNG")
    return client.post("/event-images", content=out.getvalue()).json()["id"]


def test_events_can_be_prepared_ahead_and_the_newest_date_comes_first(client):
    later, sooner = add(client, title="Later", date="2027-02-01"), add(client, title="Sooner")
    assert [(event["id"], event["title"]) for event in client.get("/events").json()] == [
        (later, "Later"),
        (sooner, "Sooner"),
    ]
    assert client.get("/events").json()[1] == {
        **WEDDING,
        "id": sooner,
        "title": "Sooner",
        "photos": 0,
        "current": False,
    }
    assert client.get("/settings").json()["settings"]["event"]["id"] is None


def test_the_current_event_reaches_guests_and_survives_a_restart(client, store):
    id = add(client)
    use(client, id)
    shown = {"id": id, "title": "Ana & Ben", "details": "Garden", "image": None}
    assert client.get("/settings").json()["settings"]["event"] == shown
    changed = client.put(f"/events/{id}", json={**WEDDING, "title": "Ana and Ben"})
    assert changed.json()["current"] is True
    restarted = Booth(SimulatedCamera((600, 400)), store)
    assert restarted.settings.event.title == "Ana and Ben"
    assert store.event_id == id


def test_without_a_current_event_photos_belong_to_none(client, store):
    id = add(client)
    use(client, id)
    assert client.delete(f"/events/{id}/current").json()["current"] is False
    assert client.get("/settings").json()["settings"]["event"]["title"] == ""
    assert client.post("/capture", json={"id": ID}).json()["event_id"] is None


def test_saving_other_settings_never_changes_the_event(client):
    old = client.get("/settings").json()["settings"]
    id = add(client)
    use(client, id)
    assert client.put("/settings", json={**old, "brightness": 5}).json()["event"]["id"] == id


def test_photos_keep_the_event_they_were_taken_at(client, store):
    first, second = add(client, title="First"), add(client, title="Second")
    use(client, first)
    assert client.post("/capture", json={"id": ID}).json()["event_id"] == first
    use(client, second)
    client.put(f"/collages/{OTHER}?filter=mono", content=small_jpeg())
    assert [photo.event_id for photo in PhotoStore(store.root, store.db).recent(None)] == [second, first]
    assert [photo["id"] for photo in client.get(f"/photos?event={first}").json()] == [ID]
    assert {event["title"]: event["photos"] for event in client.get("/events").json()} == {"First": 1, "Second": 1}


def test_photos_can_be_moved_to_another_event_and_out_of_all(client, store):
    id = add(client)
    client.post("/capture", json={"id": ID})
    for event in (id, None):
        assert client.put("/photos/event", json={"ids": [ID], "event_id": event}).status_code == 204
        assert PhotoStore(store.root, store.db).get(ID).event_id == event
    assert client.put("/photos/event", json={"ids": [ID], "event_id": OTHER}).status_code == 404
    assert client.put("/photos/event", json={"ids": [OTHER], "event_id": id}).status_code == 404


def test_only_an_unused_event_can_be_deleted(client):
    used, current, unused = add(client), add(client), add(client)
    client.post("/capture", json={"id": ID})
    client.put("/photos/event", json={"ids": [ID], "event_id": used})
    use(client, current)
    assert [client.delete(f"/events/{id}").status_code for id in (used, current, unused)] == [409, 409, 204]
    assert {event["id"] for event in client.get("/events").json()} == {used, current}


def test_an_event_with_only_a_failed_photo_can_be_deleted(client, booth):
    id = add(client)
    use(client, id)
    booth.camera.mode = "not_fired"
    assert client.post("/capture", json={"id": ID}).status_code == 502
    client.delete(f"/events/{id}/current")
    assert client.get("/events").json()[0]["photos"] == 0
    assert client.delete(f"/events/{id}").status_code == 204


def test_every_event_keeps_its_image(client):
    first, second = picture(client), picture(client)
    id = add(client, image=first)
    use(client, add(client, image=second))
    assert [client.get(f"/event-images/{image}").status_code for image in (first, second)] == [200, 200]
    client.put(f"/events/{id}", json=WEDDING)
    client.put("/settings", json=client.get("/settings").json()["settings"])
    assert client.get(f"/event-images/{first}").status_code == 404


@pytest.mark.parametrize(
    "change", [{"title": "  "}, {"title": "x" * 61}, {"details": "x" * 201}, {"date": "soon"}, {"image": "../status"}]
)
def test_refuses_a_bad_event(client, change):
    assert client.post("/events", json={**WEDDING, **change}).status_code == 422
    assert client.get("/events").json() == []


def test_an_unknown_event_is_not_found(client):
    assert client.put(f"/events/{OTHER}", json=WEDDING).status_code == 404
    assert client.put(f"/events/{OTHER}/current").status_code == 404
    assert client.delete(f"/events/{OTHER}").status_code == 404


def test_the_event_from_before_the_list_moves_into_it_once(store):
    old = {"event": {"title": "Ana & Ben", "details": "Garden", "image": None}}
    store.db.run("INSERT INTO settings (value) VALUES (%s)", (json.dumps(old),))
    for _ in range(2):
        booth = Booth(SimulatedCamera((600, 400)), store)
        [event] = client_for(booth).get("/events").json()
        assert (event["title"], event["details"], event["current"]) == ("Ana & Ben", "Garden", True)


def test_a_database_from_before_events_keeps_its_photos(db, store):
    db.run("ALTER TABLE photos DROP COLUMN event_id; DROP TABLE events")
    db.run(
        "INSERT INTO photos (id, created_at, state, kind, width, height) VALUES (%s, now(), 'saved', 'guest', 60, 40)",
        (ID,),
    )
    store.original_path(ID).parent.mkdir()
    store.original_path(ID).write_bytes(small_jpeg())
    upgraded = Database(db.url)
    upgraded.prepare(wait_seconds=0)
    [photo] = PhotoStore(store.root, upgraded).recent(None)
    upgraded.close()
    assert (photo.id, photo.event_id) == (ID, None)


def test_the_gallery_gets_every_photo(client, store):
    for i in range(101):
        client.put(f"/collages/0b0e8c5a-6a39-4a52-9d9d-{i:012}?filter=mono", content=small_jpeg())
    assert len(client.get("/photos").json()) == 101
