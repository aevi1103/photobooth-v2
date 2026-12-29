import io

import psycopg
import pytest
from PIL import Image

from booth import compress
from booth.api import from_env
from booth.compress import CompressError, compress_jpeg
from booth.store import PhotoStore

from .test_store import ID, small_jpeg


def opened(data: bytes) -> Image.Image:
    image = Image.open(io.BytesIO(data))
    image.load()
    return image


def stored(db) -> dict[str, bytes]:
    return {row["id"]: bytes(row["jpeg"]) for row in db.run("SELECT photo_id::text AS id, jpeg FROM images")}


@pytest.fixture
def saved(store, jpeg):
    store.begin(ID, "guest")
    store.save_original(ID, jpeg)
    return store


def test_compresses_to_print_size_and_keeps_the_colors(jpeg):
    result = compress_jpeg(jpeg)
    assert opened(result).size == (3600, 2400)
    assert len(result) < len(jpeg) / 2
    small = opened(compress_jpeg(small_jpeg()))
    assert small.size == (60, 40)  # never enlarged
    assert all(abs(a - b) <= 4 for a, b in zip(small.getpixel((30, 20)), (200, 80, 40), strict=True))


def test_refuses_what_is_not_a_photo():
    with pytest.raises(CompressError):
        compress_jpeg(b"not a photo")


def test_the_database_gets_a_small_copy_and_the_original_stays(saved, db, jpeg):
    saved.compress_waiting()
    assert opened(stored(db)[ID]).size == (3600, 2400)
    assert saved.original_path(ID).read_bytes() == jpeg


def test_the_filtered_photo_replaces_the_copy_and_leaves_only_the_original_on_disk(saved, db):
    saved.compress_waiting()
    saved.save_filtered(ID, small_jpeg(), "mono")
    assert opened(saved.image(ID)).size == (60, 40)  # available at once
    saved.compress_waiting()
    assert opened(stored(db)[ID]).size == (60, 40)
    assert opened(saved.image(ID)).size == (60, 40)
    assert [file.name for file in saved.original_path(ID).parent.iterdir()] == ["original.jpg"]


def test_a_filtered_photo_waits_on_disk_during_an_outage(saved, db, monkeypatch):
    def fail(*_):
        raise psycopg.OperationalError("database is down")

    with monkeypatch.context() as outage:
        outage.setattr(db, "run", fail)
        saved.save_filtered(ID, small_jpeg(), "mono")
        saved.compress_waiting()
        assert saved.filtered_path(ID).exists()
        assert saved.image(ID) == small_jpeg()
    restarted = PhotoStore(saved.root, db)
    restarted.compress_waiting()
    assert opened(stored(db)[ID]).size == (60, 40)
    assert not restarted.filtered_path(ID).exists()


def test_a_newer_filtered_photo_is_never_deleted_unsaved(saved, db, monkeypatch):
    newer = compress_jpeg(small_jpeg())

    def slow(data):
        saved.save_filtered(ID, newer, "warm")  # arrives while the older one is being compressed
        monkeypatch.undo()
        return data

    saved.save_filtered(ID, small_jpeg(), "mono")
    monkeypatch.setattr("booth.store.compress_jpeg", slow)
    saved.compress_waiting()
    assert saved.filtered_path(ID).read_bytes() == newer
    saved.compress_waiting()
    assert not saved.filtered_path(ID).exists()


def test_failed_compression_keeps_the_filtered_file(saved, monkeypatch):
    def fail(_):
        raise CompressError("broken")

    monkeypatch.setattr("booth.store.compress_jpeg", fail)
    saved.save_filtered(ID, small_jpeg(), "mono")
    saved.compress_waiting()
    assert saved.image(ID) == small_jpeg()


def test_a_restart_does_not_compress_again(saved, db, monkeypatch):
    saved.compress_waiting()
    monkeypatch.setattr("booth.store.compress_jpeg", lambda _: pytest.fail("compressed twice"))
    PhotoStore(saved.root, db).compress_waiting()


def test_a_missing_ffmpeg_is_noticed_at_the_start(monkeypatch):
    monkeypatch.setattr(compress.shutil, "which", lambda _: None)
    with pytest.raises(SystemExit, match="ffmpeg"):
        from_env()
