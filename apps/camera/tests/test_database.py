import json
import uuid

import psycopg
import pytest

from booth.camera import SimulatedCamera
from booth.db import Database
from booth.service import Booth, BoothError
from booth.settings import Settings
from booth.store import PhotoStore

from .test_store import ID, small_jpeg


@pytest.fixture
def outage(db, monkeypatch):
    """Call it to take the database away; call the result to bring it back."""

    def start():
        def fail(*_):
            raise psycopg.OperationalError("database is down")

        monkeypatch.setattr(db, "run", fail)
        return lambda: monkeypatch.undo()

    return start


def rows(db):
    return db.run("SELECT id::text, state, kind, filter FROM photos ORDER BY created_at")


def test_photos_are_recorded_in_the_database(db, store):
    store.begin(ID, "guest")
    assert rows(db) == [{"id": ID, "state": "pending", "kind": "guest", "filter": None}]
    store.save_original(ID, small_jpeg())
    photo = store.save_filtered(ID, small_jpeg(), "mono")
    assert rows(db) == [{"id": ID, "state": "saved", "kind": "guest", "filter": "mono"}]
    assert PhotoStore(store.root, db).get(ID) == photo
    assert not (store.root / "photos" / ID / "photo.json").exists()


def test_a_database_outage_never_costs_a_photo(db, store, outage):
    booth = Booth(SimulatedCamera((600, 400)), store)
    restore = outage()
    assert booth.capture(ID).state == "saved"
    booth.idle_check()
    assert any("database" in warning for warning in booth.status()["warnings"])
    restore()
    assert rows(db) == []
    store.sync()
    assert rows(db) == [{"id": ID, "state": "saved", "kind": "guest", "filter": None}]
    assert booth.status()["warnings"] == []


def test_photos_come_back_after_an_outage_and_a_restart(db, store, outage):
    restore = outage()
    store.begin(ID, "guest")
    store.save_original(ID, small_jpeg())
    restore()
    photo = PhotoStore(store.root, db).get(ID)
    assert (photo.state, photo.kind, photo.width) == ("saved", "recovered", 60)
    assert len(rows(db)) == 1


def test_imports_photos_from_before_the_database(db, tmp_path):
    folder = tmp_path / "photos" / ID
    folder.mkdir(parents=True)
    (folder / "original.jpg").write_bytes(small_jpeg())
    old = {
        "id": ID, "created_at": "2026-12-29T05:06:35.673936+00:00", "state": "saved", "kind": "staff",
        "width": 60, "height": 40, "filter": "warm",
    }  # fmt: skip
    (folder / "photo.json").write_text(json.dumps(old))
    for _ in range(2):  # the second start must not import again
        assert vars(PhotoStore(tmp_path, db).get(ID)) == {**old, "event_id": None, "cloud": None, "orientation": "landscape"}
    assert len(rows(db)) == 1
    assert (folder / "photo.json").exists()


def test_a_photo_whose_files_were_deleted_is_not_listed(db, store):
    store.begin(ID, "guest")
    store.save_original(ID, small_jpeg())
    store.original_path(ID).unlink()
    assert PhotoStore(store.root, db).recent(10) == []


def test_settings_are_not_accepted_during_an_outage(store, outage):
    booth = Booth(SimulatedCamera((600, 400)), store)
    outage()
    with pytest.raises(BoothError) as error:
        booth.update_settings(Settings(brightness=10))
    assert error.value.code == "database"
    assert booth.settings.brightness == 0


def test_reconnects_after_the_connection_is_cut(db):
    pid = db.run("SELECT pg_backend_pid() AS pid")[0]["pid"]
    other = Database(db.url)
    other.run("SELECT pg_terminate_backend(%s)", (pid,))
    other.close()
    assert db.run("SELECT 1 AS one") == [{"one": 1}]


def test_stops_with_a_clear_message_when_the_database_never_answers():
    missing = Database("postgresql://booth@127.0.0.1:1/none")
    with pytest.raises(SystemExit, match="database"):
        missing.prepare(wait_seconds=0)


def test_one_bad_record_does_not_hold_up_the_others(db, store):
    bad, good = str(uuid.uuid4()), str(uuid.uuid4())
    store.begin(bad, "not-a-kind")
    store.begin(good, "guest")
    store.sync()
    assert [row["id"] for row in rows(db)] == [good]


def test_a_database_from_before_collages_accepts_them(db, store):
    db.run(
        "ALTER TABLE photos DROP CONSTRAINT photos_kind_check;"
        " ALTER TABLE photos ADD CONSTRAINT photos_kind_check CHECK (kind IN ('guest', 'staff', 'recovered'))"
    )
    db.prepare(wait_seconds=0)
    store.begin(ID, "collage")
    assert rows(db)[0]["kind"] == "collage"
