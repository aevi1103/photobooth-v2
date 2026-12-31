import io
import json
import threading
from datetime import UTC, datetime, timedelta

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from booth.api import create_app, from_env
from booth.camera import SimulatedCamera
from booth.cloud import PAGE, Cloud
from booth.service import Booth
from booth.sharing import Sharing, file_names
from booth.store import PhotoStore

from .test_store import small_jpeg

FIRST, SECOND, THIRD = (f"{i}b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11" for i in (1, 2, 3))


class FakeGallery:
    """Enough of apps/gallery and of the file storage to see what the booth sends."""

    def __init__(self):
        self.tables = {"links": {}, "events": {}, "photos": {}}
        self.files: dict[str, bytes] = {}
        self.uploads: list[str] = []
        self.answer: int | None = None  # a status that every request gets
        self.refuse_files = False
        self.down = False

    def __call__(self, request: httpx.Request) -> httpx.Response:
        if self.down:
            raise httpx.ConnectError("no internet")
        if request.url.host == "files.example":
            return self._store(request)
        assert request.headers["authorization"] == "Bearer secret"
        if self.answer:
            return httpx.Response(self.answer)
        route = request.url.path.removeprefix("/api/booth/")
        if route == "files":
            name = json.loads(request.content)["name"]
            return httpx.Response(200, json={"url": f"https://files.example/?pathname={name}&signature=x"})
        table = self.tables[route]
        if request.method == "GET":
            after = request.url.params.get("after", "")
            rows = [table[id] for id in sorted(table) if id > after]
            return httpx.Response(200, json=rows[:PAGE])
        if request.method == "DELETE":
            for id in request.url.params.get_list("id"):
                table.pop(id, None)
                if route == "photos":
                    for name in file_names(id):
                        self.files.pop(name, None)
            return httpx.Response(200, json=[])
        row = json.loads(request.content)
        table[row["id"]] = {"opened_at": None, **row} if route == "links" else row
        return httpx.Response(200, json=table[row["id"]])

    def _store(self, request: httpx.Request) -> httpx.Response:
        assert "authorization" not in request.headers  # the booth's key stays between the booth and the gallery
        if self.refuse_files:
            return httpx.Response(413)
        name = request.url.params["pathname"]
        self.uploads.append(name)
        self.files[name] = request.content
        return httpx.Response(200, json={})

    @property
    def photos(self) -> set[str]:
        return set(self.tables["photos"])


@pytest.fixture
def gallery():
    return FakeGallery()


def sharing_for(store, gallery) -> Sharing:
    cloud = Cloud("https://gallery.example/", "secret", httpx.MockTransport(gallery))
    return Sharing(store, cloud, "https://gallery.example/")


@pytest.fixture
def booth(store, gallery):
    booth = Booth(SimulatedCamera((600, 400)), store, sharing_for(store, gallery))
    booth.idle_check()
    return booth


@pytest.fixture
def client(booth):
    return TestClient(create_app(booth), base_url="http://localhost")


@pytest.fixture
def event(client) -> str:
    return add_event(client, "Ana & Ben")


def add_event(client, title: str) -> str:
    id = client.post("/events", json={"title": title, "date": "2027-01-10"}).json()["id"]
    client.put(f"/events/{id}/current")
    return id


def take(client, id: str, filter: str | None = "mono", kind: str = "guest"):
    assert client.post("/capture", json={"id": id, "kind": kind}).status_code == 200
    if filter:
        client.put(f"/photos/{id}/filtered?filter={filter}", content=small_jpeg())


def share(client, event: str, days: int = 7) -> str:
    response = client.post(f"/events/{event}/share", json={"days": days})
    assert response.status_code == 200
    return response.json()["url"]


def sync(booth):
    booth.store.compress_waiting()
    booth.sharing.sync()


def states(client) -> dict:
    return client.get("/sharing").json()["photos"]


def test_nothing_goes_online_until_staff_share(client, booth, event, gallery):
    take(client, FIRST)
    sync(booth)
    assert gallery.files == {} and gallery.photos == set()
    assert client.get("/sharing").json() == {
        "configured": True, "online": True, "error": None, "shares": [], "photos": {},
    }  # fmt: skip


def test_a_shared_event_uploads_guest_photos_and_collages_only(client, booth, event, gallery):
    take(client, FIRST)
    take(client, SECOND, filter=None, kind="staff")
    client.put(f"/collages/{THIRD}?filter=mono", content=small_jpeg())
    url = share(client, event)
    assert url.startswith("https://gallery.example/g/")
    sync(booth)
    assert gallery.photos == {FIRST, THIRD}
    assert set(gallery.files) == {f"{id}{size}.jpg" for id in (FIRST, THIRD) for size in ("", "-small")}
    assert gallery.tables["events"][event]["name"] == "Ana & Ben"
    assert states(client) == {FIRST: "uploaded", THIRD: "uploaded"}
    [link] = gallery.tables["links"].values()
    assert link["one_time"] is True
    assert url.rsplit("/", 1)[1] not in json.dumps(gallery.tables)  # only its hash leaves the booth


def test_new_photos_of_a_shared_event_follow_by_themselves(client, booth, event, gallery):
    share(client, event)
    take(client, FIRST)
    add_event(client, "Another event")
    take(client, SECOND)
    sync(booth)
    assert gallery.photos == {FIRST}


def test_photos_taken_without_internet_follow_later(client, booth, event, gallery):
    share(client, event)
    gallery.down = True
    take(client, FIRST)
    sync(booth)
    status = client.get("/sharing").json()
    assert (status["online"], status["photos"]) == (False, {FIRST: "waiting"})
    gallery.down = False
    sync(booth)
    assert states(client) == {FIRST: "uploaded"}
    assert client.get("/sharing").json()["online"] is True


def test_a_guest_photo_goes_online_only_with_its_filter(client, booth, event, gallery):
    share(client, event)
    take(client, FIRST, filter=None)
    booth.store.change([FIRST], created_at=(datetime.now(UTC) - timedelta(hours=5)).isoformat())
    sync(booth)
    assert gallery.photos == set() and gallery.files == {}
    filtered = small_jpeg()
    client.put(f"/photos/{FIRST}/filtered?filter=mono", content=filtered)
    booth.sharing.sync()  # before its compressed copy is ready
    assert gallery.files[f"{FIRST}.jpg"] == filtered


def test_an_original_that_is_already_online_is_removed(client, booth, event, gallery):
    share(client, event)
    take(client, FIRST, filter=None)
    booth.store.change([FIRST], created_at="2026-01-10T10:00:00+00:00")
    gallery.tables["photos"][FIRST] = {
        "id": FIRST, "event_id": event, "created_at": "2027-01-10T10:00:00+00:00", "kind": "guest", "filter": None,
        "width": 600, "height": 400, "in_gallery": True, "by_hand": False,
    }  # fmt: skip
    gallery.files[f"{FIRST}.jpg"] = b"original"
    sync(booth)
    assert gallery.photos == set() and gallery.files == {}
    assert booth.store.original_path(FIRST).exists()


def test_a_new_filter_replaces_the_online_photo_once(client, booth, event, gallery):
    share(client, event)
    take(client, FIRST)
    sync(booth)
    sync(booth)
    assert gallery.uploads.count(f"{FIRST}.jpg") == 1
    client.put(f"/photos/{FIRST}/filtered?filter=warm", content=small_jpeg())
    sync(booth)
    assert gallery.uploads.count(f"{FIRST}.jpg") == 2
    assert gallery.tables["photos"][FIRST]["filter"] == "warm"


def test_turning_a_share_off_removes_its_photos(client, booth, event, gallery):
    take(client, FIRST)
    share(client, event)
    sync(booth)
    assert client.delete(f"/events/{event}/share").status_code == 204
    assert states(client) == {FIRST: "removing"}
    sync(booth)
    assert (gallery.files, gallery.photos, gallery.tables["links"]) == ({}, set(), {})
    assert booth.store.original_path(FIRST).exists()


def test_an_expired_share_removes_its_photos(client, booth, event, gallery):
    take(client, FIRST)
    share(client, event)
    sync(booth)
    [link] = booth.sharing._links
    link["expires_at"] = (datetime.now(UTC) - timedelta(minutes=1)).isoformat()
    gallery.tables["links"] = {link["id"]: link}
    sync(booth)
    assert gallery.photos == set()
    assert client.get("/sharing").json()["shares"] == []


def test_a_new_link_replaces_the_old_one(client, booth, event, gallery):
    assert share(client, event) != share(client, event)
    assert len(gallery.tables["links"]) == 1


def test_photos_uploaded_by_hand_are_private_until_their_event_is_shared(client, booth, event, gallery):
    take(client, FIRST, kind="staff", filter=None)
    assert client.put("/photos/cloud", json={"ids": [FIRST], "cloud": "upload"}).status_code == 204
    sync(booth)
    row = gallery.tables["photos"][FIRST]
    assert (row["by_hand"], row["in_gallery"], gallery.tables["links"]) == (True, True, {})
    assert PhotoStore(booth.store.root, booth.store.db).get(FIRST).cloud == "upload"


def test_a_photo_taken_out_stays_out(client, booth, event, gallery):
    take(client, FIRST)
    share(client, event)
    sync(booth)
    client.put("/photos/cloud", json={"ids": [FIRST], "cloud": "leave-out"})
    sync(booth)
    assert gallery.photos == set() and gallery.files == {}
    sync(booth)
    assert gallery.photos == set()


def test_a_moved_photo_leaves_the_old_customers_gallery(client, booth, event, gallery):
    take(client, FIRST)
    share(client, event)
    sync(booth)
    other = add_event(client, "Another event")
    client.put("/photos/event", json={"ids": [FIRST], "event_id": other})
    sync(booth)
    assert gallery.photos == set()


def test_one_photo_can_be_shared_at_once_for_any_phone(client, booth, event, gallery):
    take(client, FIRST, kind="staff", filter=None)
    assert client.post(f"/photos/{FIRST}/share").status_code == 503  # its compressed copy is not ready
    booth.store.compress_waiting()
    assert client.post(f"/photos/{FIRST}/share").json()["url"].startswith("https://gallery.example/p/")
    [link] = gallery.tables["links"].values()
    assert (link["photo_id"], link["event_id"], link["one_time"]) == (FIRST, None, False)
    row = gallery.tables["photos"][FIRST]
    assert (row["in_gallery"], row["by_hand"]) == (False, False)
    sync(booth)
    assert gallery.photos == {FIRST}
    assert client.get("/sharing").json()["shares"] == []
    assert client.post(f"/photos/{SECOND}/share").status_code == 404


def guest_link(client, id: str) -> str | None:
    response = client.post(f"/photos/{id}/guest-link")
    assert response.status_code == 200
    return response.json()["url"]


def test_a_guest_gets_a_link_to_a_finished_picture_only(client, booth, gallery):
    sync(booth)
    take(client, FIRST)
    client.put(f"/collages/{SECOND}?filter=mono", content=small_jpeg())
    for id in (FIRST, SECOND):
        assert guest_link(client, id).startswith("https://gallery.example/p/")
    assert gallery.uploads == []  # the guest does not wait for the upload
    sync(booth)
    assert gallery.photos == {FIRST, SECOND}
    assert gallery.tables["photos"][FIRST]["in_gallery"] is False
    links = gallery.tables["links"].values()
    assert {(link["photo_id"], link["open_hours"], link["one_time"]) for link in links} == {
        (FIRST, 24, False), (SECOND, 24, False),
    }  # fmt: skip


def test_other_photos_get_no_guest_link(client, booth, gallery):
    sync(booth)
    take(client, FIRST, filter=None)
    take(client, SECOND, kind="staff")
    assert [guest_link(client, id) for id in (FIRST, SECOND, THIRD)] == [None, None, None]
    assert gallery.tables["links"] == {}


def test_there_is_no_guest_link_without_internet(client, booth, gallery):
    take(client, FIRST)
    assert guest_link(client, FIRST) is None  # not online yet
    sync(booth)
    gallery.down = True
    assert guest_link(client, FIRST) is None
    assert booth.sharing.online is False


def test_a_guest_link_does_not_wait_for_an_upload(client, booth, gallery):
    sync(booth)
    take(client, FIRST)
    with booth.sharing._lock:  # as during a slow upload
        assert guest_link(client, FIRST)


def test_staff_can_take_out_a_photo_that_has_a_guest_link(client, booth, gallery):
    sync(booth)
    take(client, FIRST)
    guest_link(client, FIRST)
    sync(booth)
    client.put("/photos/cloud", json={"ids": [FIRST], "cloud": "leave-out"})
    sync(booth)
    assert gallery.photos == set() and gallery.files == {}
    assert client.post(f"/photos/{FIRST}/share").status_code == 200  # staff can still show it themselves
    assert gallery.photos == {FIRST}


def test_a_saved_link_without_opening_hours_still_works(client, booth, event, gallery):
    take(client, FIRST)
    booth.store.compress_waiting()
    client.post(f"/photos/{FIRST}/share")
    for link in booth.sharing._links:
        link.pop("open_hours", None)
    assert states(client) == {FIRST: "uploaded"}


def test_sharing_is_refused_without_internet(client, booth, event, gallery):
    take(client, FIRST)
    booth.store.compress_waiting()
    gallery.down = True
    for path in (f"/events/{event}/share", f"/photos/{FIRST}/share"):
        response = client.post(path, json={"days": 7})
        assert (response.status_code, response.json()["code"]) == (503, "sharing")


def test_the_last_known_state_survives_a_restart_without_internet(client, booth, event, gallery):
    take(client, FIRST)
    share(client, event)
    sync(booth)
    gallery.down = True
    take(client, SECOND)
    booth.store.compress_waiting()
    restarted = sharing_for(PhotoStore(booth.store.root, booth.store.db), gallery)
    restarted.sync()
    assert restarted.status()["photos"] == {FIRST: "uploaded", SECOND: "waiting"}
    assert [share["event_id"] for share in restarted.status()["shares"]] == [event]


def test_photos_of_another_booth_are_left_alone(client, booth, event, gallery):
    gallery.tables["photos"][THIRD] = {
        "id": THIRD, "event_id": None, "created_at": "2027-01-10T10:00:00+00:00", "kind": "guest", "filter": None,
        "width": 60, "height": 40, "in_gallery": False, "by_hand": False,
    }  # fmt: skip
    sync(booth)
    assert gallery.photos == {THIRD}


def test_all_pages_of_online_photos_are_read(booth, gallery):
    ids = [f"{i:08x}-0000-4000-8000-000000000000" for i in range(PAGE + 1)]
    gallery.tables["photos"] = {id: {"id": id} for id in ids}
    assert [row["id"] for row in booth.sharing.cloud.photos()] == ids


def test_a_refused_photo_does_not_hold_up_the_links(client, booth, event, gallery, caplog):
    share(client, event)
    take(client, FIRST)
    gallery.refuse_files = True
    sync(booth)
    status = client.get("/sharing").json()
    assert (status["online"], status["photos"]) == (True, {FIRST: "waiting"})
    assert "storage may be full" in status["error"]
    assert "signature" not in caplog.text


def test_a_wrong_key_is_explained(client, booth, gallery):
    gallery.answer = 401
    sync(booth)
    status = client.get("/sharing").json()
    assert status["online"] is False
    assert "BOOTH_KEY" in status["error"]


def test_a_renamed_event_is_renamed_for_the_customer(client, booth, event, gallery):
    share(client, event)
    client.put(f"/events/{event}", json={"title": "Ana and Ben", "date": "2027-01-10"})
    sync(booth)
    assert gallery.tables["events"][event]["name"] == "Ana and Ben"


def test_a_shared_event_cannot_be_deleted(client, event):
    share(client, event)
    client.delete(f"/events/{event}/current")
    assert client.delete(f"/events/{event}").status_code == 409


def test_the_small_copy_is_small(client, booth, event, gallery, jpeg):
    client.put(f"/collages/{FIRST}?filter=mono", content=jpeg)
    share(client, event)
    sync(booth)
    with Image.open(io.BytesIO(gallery.files[f"{FIRST}-small.jpg"])) as small:
        assert max(small.size) == 640


def test_guests_never_wait_for_an_upload(client, booth, event, gallery):
    share(client, event)
    with booth.sharing._lock:  # as during a slow upload
        take(client, FIRST)
        assert client.get("/status").status_code == 200
        assert states(client) == {FIRST: "waiting"}


def test_the_background_loop_stops_when_asked(booth, event):
    stopping = threading.Event()
    loop = threading.Thread(target=booth.sharing.run, args=(stopping,))
    loop.start()
    stopping.set()
    booth.sharing.wake()
    loop.join(timeout=5)
    assert not loop.is_alive()


def test_without_settings_sharing_is_off(store, client):
    plain = TestClient(create_app(Booth(SimulatedCamera((600, 400)), store)), base_url="http://localhost")
    id = add_event(plain, "Ana & Ben")
    assert plain.get("/sharing").json()["configured"] is False
    assert plain.post(f"/events/{id}/share", json={"days": 7}).status_code == 503
    take(plain, FIRST)
    assert guest_link(plain, FIRST) is None


@pytest.mark.parametrize(("key", "configured"), [("secret", True), ("", False)])
def test_sharing_needs_all_of_its_settings(monkeypatch, tmp_path, db, key, configured):
    settings = {"GALLERY_URL": "https://g.example", "BOOTH_KEY": key}
    for name, value in {**settings, "DATABASE_URL": db.url, "BOOTH_DATA": str(tmp_path)}.items():
        monkeypatch.setenv(name, value)
    client = TestClient(from_env(), base_url="http://localhost")
    assert client.get("/sharing").json()["configured"] is configured


def test_a_database_outage_does_not_stop_sharing_for_good(client, booth, event, gallery, monkeypatch):
    share(client, event)
    take(client, FIRST)
    booth.store.compress_waiting()

    def fail(*_):
        raise psycopg.OperationalError("database is down")

    with monkeypatch.context() as outage:
        outage.setattr(booth.store.db, "run", fail)
        booth.sharing.sync()
        assert gallery.photos == set()
    booth.sharing.sync()
    assert gallery.photos == {FIRST}


def test_the_links_are_read_once_for_all_photos(client, booth, event, monkeypatch):
    for id in (FIRST, SECOND, THIRD):
        take(client, id)
    client.post(f"/events/{event}/share", json={"days": 7})
    booth.sharing.sync()
    reads = []
    read = booth.sharing._working_links
    monkeypatch.setattr(booth.sharing, "_working_links", lambda: reads.append(1) or read())
    assert booth.sharing._photo_states() == dict.fromkeys((FIRST, SECOND, THIRD), "uploaded")
    assert len(reads) == 1
