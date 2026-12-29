import io
import uuid

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from booth.api import create_app
from booth.camera import SimulatedCamera
from booth.service import Booth

ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11"


@pytest.fixture
def cam():
    return SimulatedCamera((600, 400))


@pytest.fixture
def client(cam, store):
    with TestClient(create_app(Booth(cam, store)), base_url="http://localhost") as client:
        yield client


def small_jpeg() -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (60, 40), (200, 80, 40)).save(out, "JPEG")
    return out.getvalue()


def capture(client, id=ID, kind="guest"):
    return client.post("/capture", json={"id": id, "kind": kind})


def test_status_lists_every_field(client):
    assert set(client.get("/status").json()) == {
        "connected", "busy", "model", "battery", "warnings", "simulated",
        "free_bytes", "storage_low", "photo_count", "last_error",
    }  # fmt: skip


def test_capture_and_fetch(client, store):
    assert capture(client).json()["state"] == "saved"
    original = client.get(f"/photos/{ID}/original")
    assert original.headers["content-type"] == "image/jpeg"
    assert original.content == store.original_path(ID).read_bytes()
    assert [p["id"] for p in client.get("/photos?limit=5").json()] == [ID]
    assert client.get("/status").json()["photo_count"] == 1


@pytest.mark.parametrize(
    "mode,status,code", [("not_fired", 502, "not_fired"), ("lost", 410, "lost"), ("offline", 503, "offline")]
)
def test_capture_errors(client, cam, mode, status, code):
    cam.mode = mode
    response = capture(client)
    assert (response.status_code, response.json()["code"]) == (status, code)
    assert response.json()["message"]


def test_raw_mode(client, cam, monkeypatch):
    monkeypatch.setattr(cam, "fire", lambda: cam.fail("raw_mode"))
    response = capture(client)
    assert (response.status_code, response.json()["code"]) == (409, "raw_mode")


def test_storage_low(client, store):
    store.min_free_bytes = 2**62
    assert (capture(client).status_code, capture(client).json()["code"]) == (507, "storage_low")


@pytest.mark.parametrize("body", [{"id": "../x"}, {"id": ID, "kind": "recovered"}, {}])
def test_bad_capture_request(client, body):
    response = client.post("/capture", json=body)
    assert (response.status_code, response.json()["code"]) == (422, "invalid")


def test_filtered_copy(client):
    capture(client)
    url = f"/photos/{ID}/filtered"
    assert client.get(url).status_code == 404
    data = small_jpeg()
    assert client.put(f"{url}?filter=mono", content=data).json()["filter"] == "mono"
    assert Image.open(io.BytesIO(client.get(url).content)).size == (60, 40)


def test_filtered_copy_errors(client):
    url = f"/photos/{ID}/filtered?filter=mono"
    assert client.put(url, content=small_jpeg()).status_code == 404
    capture(client)
    assert client.put(url, content=b"nope").status_code == 415
    assert client.put(url, content=b"x" * 30_000_001).status_code == 413
    assert client.put(f"/photos/{ID}/filtered?filter=../x", content=small_jpeg()).status_code == 422


def test_unknown_photo(client):
    assert client.get(f"/photos/{uuid.uuid4()}/original").status_code == 404


def test_reconnect(client, cam):
    assert client.post("/reconnect").json()["connected"] is True
    cam.mode = "offline"
    assert client.post("/reconnect").status_code == 503


def test_simulate(client, cam):
    assert client.post("/simulate", json={"mode": "not_fired"}).status_code == 204
    assert cam.mode == "not_fired"
    assert client.post("/simulate", json={"mode": "bogus"}).status_code == 422


def test_simulate_is_absent_with_a_real_camera(store):
    class RealCamera(SimulatedCamera):
        simulated = False

    with TestClient(create_app(Booth(RealCamera((600, 400)), store)), base_url="http://localhost") as client:
        assert client.post("/simulate", json={"mode": "ok"}).status_code == 404


def test_other_websites_are_refused(client, cam):
    for origin in ("https://evil.example", "http://localhost:3000", "null"):
        assert client.post("/capture", json={"id": ID}, headers={"Origin": origin}).status_code == 403
    assert client.get("/status", headers={"Host": "evil.example"}).status_code == 400
    assert cam.shots_fired == 0


@pytest.mark.parametrize("host", ["localhost:8000", "127.0.0.1:8000", "camera:8000", "host.docker.internal:8000"])
def test_allowed_hosts(client, host):
    assert client.get("/status", headers={"Host": host}).status_code == 200


def test_thumbnail_is_small_and_shows_the_chosen_look(client, store):
    capture(client)
    original = client.get(f"/photos/{ID}/thumbnail")
    assert Image.open(io.BytesIO(original.content)).size == (480, 320)
    client.put(f"/photos/{ID}/filtered?filter=mono", content=small_jpeg())
    filtered = client.get(f"/photos/{ID}/thumbnail")
    assert Image.open(io.BytesIO(filtered.content)).size == (60, 40)
    assert client.get(f"/photos/{uuid.uuid4()}/thumbnail").status_code == 404


def test_a_collage_is_kept_like_a_photo(client, store):
    capture(client)
    collage = str(uuid.uuid4())
    for _ in range(2):  # the web app may send it again
        saved = client.put(f"/collages/{collage}?filter=mono", content=small_jpeg())
        assert saved.status_code == 200
    newest = client.get("/photos").json()[0]
    assert (newest["id"], newest["kind"], newest["filter"], newest["width"]) == (collage, "collage", "mono", 60)
    assert client.get(f"/photos/{collage}/original").content == small_jpeg()
    assert client.get(f"/photos/{collage}/thumbnail").status_code == 200
    assert store.db.run("SELECT kind FROM photos WHERE id = %s", (collage,)) == [{"kind": "collage"}]


def test_a_collage_never_replaces_a_photo(client):
    capture(client)
    before = client.get(f"/photos/{ID}/original").content
    assert client.put(f"/collages/{ID}?filter=none", content=small_jpeg()).status_code == 409
    assert client.get(f"/photos/{ID}/original").content == before
    other = str(uuid.uuid4())
    assert client.put(f"/collages/{other}?filter=none", content=b"not a picture").status_code == 415
    assert client.put(f"/collages/{other}?filter=../x", content=small_jpeg()).status_code == 422
    assert len(client.get("/photos").json()) == 1
