import threading
import time
import uuid
from unittest.mock import Mock

import pytest

from booth.camera import SimulatedCamera
from booth.service import Booth, BoothError

ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11"


@pytest.fixture
def cam():
    return SimulatedCamera((600, 400))


@pytest.fixture
def booth(cam, store):
    return Booth(cam, store)


@pytest.fixture
def running(booth):
    booth.start()
    wait_until(lambda: booth.status()["connected"])
    yield booth
    booth.stop()


def wait_until(ready, seconds=5):
    end = time.monotonic() + seconds
    while not ready():
        assert time.monotonic() < end, "waited too long"
        time.sleep(0.01)


def failure(booth, id=ID) -> str:
    with pytest.raises(BoothError) as error:
        booth.capture(id)
    return error.value.code


def test_capture_saves_a_full_size_photo_and_clears_the_camera(store):
    cam = SimulatedCamera()
    booth = Booth(cam, store)
    photo = booth.capture(ID)
    assert (photo.id, photo.state, photo.kind) == (ID, "saved", "guest")
    assert (photo.width, photo.height) == (6240, 4160)
    assert store.original_path(ID).exists()
    assert cam.list_files() == []


def test_same_id_never_fires_twice(booth, cam):
    assert booth.capture(ID) == booth.capture(ID)
    assert cam.shots_fired == 1


def test_download_failure_is_recovered_without_refiring(booth, cam):
    cam.mode = "download_fails_once"
    assert booth.capture(ID).state == "saved"
    assert cam.shots_fired == 1


def test_lost_photo_is_reported_and_never_refired(booth, cam):
    cam.mode = "lost"
    assert [failure(booth), failure(booth)] == ["lost", "lost"]
    assert cam.shots_fired == 1


def test_focus_failure_reports_not_fired(booth, cam, store):
    cam.mode = "not_fired"
    assert failure(booth) == "not_fired"
    assert store.count() == 0


def test_failed_id_does_not_fire_later(booth, cam):
    cam.mode = "not_fired"
    failure(booth)
    cam.mode = "ok"
    assert failure(booth) == "lost"
    assert cam.shots_fired == 0


def test_photo_is_kept_when_firing_reports_an_error_after_the_shutter(booth, cam, monkeypatch):
    fire = cam.fire

    def fires_then_fails():
        fire()
        cam.fail("not_fired")

    monkeypatch.setattr(cam, "fire", fires_then_fails)
    assert booth.capture(ID).state == "saved"
    assert cam.shots_fired == 1


def test_camera_button_photo_is_kept_apart(booth, cam, store):
    cam.press_shutter_button()
    photo = booth.capture(ID)
    assert photo.id == ID and photo.kind == "guest"
    assert [p.kind for p in store.recent(10)].count("recovered") == 1


def test_camera_button_photo_is_never_given_to_a_failed_guest(booth, cam, store):
    cam.mode = "not_fired"
    failure(booth)
    cam.mode = "ok"
    cam.press_shutter_button()
    assert failure(booth) == "lost"
    assert [p.kind for p in store.recent(10)] == ["recovered"]


def test_unreadable_file_on_the_camera_does_not_stop_the_booth(booth, cam):
    cam.files["/store/MOVIE.MOV"] = b"not a photo"
    assert booth.capture(ID).id == ID
    assert cam.list_files() == ["/store/MOVIE.MOV"]


def test_camera_copy_deleted_only_after_save(booth, cam, store, monkeypatch):
    monkeypatch.setattr(store, "save_original", Mock(side_effect=OSError))
    with pytest.raises(BoothError):
        booth.capture(ID)
    assert len(cam.list_files()) == 1


def test_photo_stranded_by_a_disk_error_is_saved_later_for_the_same_guest(booth, cam, store, monkeypatch):
    with monkeypatch.context() as patch:
        patch.setattr(store, "save_original", Mock(side_effect=OSError))
        failure(booth)
    booth.idle_check()
    assert store.get(ID).state == "saved"
    assert cam.list_files() == []


def test_failed_delete_does_not_fail_or_duplicate_the_photo(booth, cam, store, monkeypatch):
    with monkeypatch.context() as patch:
        patch.setattr(cam, "delete", lambda path: cam.fail("offline"))
        assert booth.capture(ID).state == "saved"
    booth.idle_check()
    booth.idle_check()
    assert store.count() == 1
    assert cam.list_files() == []


def test_second_press_is_busy_while_status_stays_quick(booth, cam):
    booth.idle_check()
    cam.mode = "slow"
    first = threading.Thread(target=booth.capture, args=(ID,))
    first.start()
    time.sleep(0.3)
    assert failure(booth, str(uuid.uuid4())) == "busy"
    started = time.monotonic()
    assert booth.status()["busy"] is True
    assert time.monotonic() - started < 0.2
    first.join()
    assert cam.shots_fired == 1


def test_press_during_the_idle_check_waits_instead_of_failing(booth, cam, monkeypatch):
    check = cam.check
    monkeypatch.setattr(cam, "check", lambda: (time.sleep(0.5), check())[1])
    booth.reconnect()
    idle = threading.Thread(target=booth.idle_check)
    idle.start()
    time.sleep(0.1)
    assert booth.capture(ID).state == "saved"
    idle.join()


def test_low_storage_never_fires(cam, store):
    store.min_free_bytes = 2**62
    booth = Booth(cam, store)
    assert failure(booth) == "storage_low"
    assert cam.shots_fired == 0
    assert booth.status()["storage_low"] is True


def test_reconnects_by_itself_without_firing(booth, cam):
    booth.idle_check()
    cam.mode = "offline"
    booth.idle_check()
    assert booth.status()["connected"] is False
    assert failure(booth) == "offline"
    cam.mode = "ok"
    booth.idle_check()
    assert booth.status()["connected"] is True
    assert cam.shots_fired == 0
    assert booth.capture(str(uuid.uuid4())).state == "saved"


def test_status_reports_the_last_error(booth, cam):
    assert booth.status()["last_error"] is None
    cam.mode = "not_fired"
    failure(booth)
    assert booth.status()["last_error"]["code"] == "not_fired"


def test_file_that_cannot_be_downloaded_does_not_block_guests(booth, cam, monkeypatch):
    stuck = cam.press_shutter_button()
    download = cam.download
    monkeypatch.setattr(cam, "download", lambda path: cam.fail("download_failed") if path == stuck else download(path))
    assert booth.capture(ID).state == "saved"


def test_non_photo_is_downloaded_once_and_leaves_no_record(booth, cam, store, monkeypatch):
    cam.files["/store/MOVIE.MOV"] = b"not a photo"
    download = Mock(side_effect=cam.download)
    monkeypatch.setattr(cam, "download", download)
    for _ in range(3):
        booth.idle_check()
    assert download.call_count == 1
    assert list((store.root / "photos").iterdir()) == []


def test_shutter_fired_without_a_file_is_reported_as_lost(booth, cam, store, monkeypatch):
    monkeypatch.setattr(cam, "fire", lambda: cam.fail("download_failed"))
    assert failure(booth) == "lost"
    assert store.get(ID).state == "lost"


def frames(booth, count) -> list[bytes | None]:
    number, found = booth.live.number, []
    for _ in range(count):
        number, frame = booth.live.next(number)
        found.append(frame)
    return found


def test_the_live_picture_moves(running):
    first, second = frames(running, 2)
    assert first[:2] == b"\xff\xd8" and first != second


def test_the_camera_gives_no_live_picture_while_nobody_watches(running, cam, monkeypatch):
    frames(running, 1)
    monkeypatch.setattr("booth.live.WATCHED_SECONDS", 0.1)
    time.sleep(0.4)
    number = running.live.number
    time.sleep(0.3)
    assert running.live.number == number


def test_a_new_viewer_never_gets_an_old_picture(running, cam):
    frames(running, 1)
    cam.mode = "no_preview"
    time.sleep(0.2)
    assert frames(running, 1) == [None]


def test_photos_and_checks_get_their_turn_during_the_live_picture(running, cam):
    watching = threading.Event()

    def watch():
        while not watching.is_set():
            frames(running, 5)

    viewers = [threading.Thread(target=watch) for _ in range(2)]
    for viewer in viewers:
        viewer.start()
    try:
        frames(running, 2)
        started = time.monotonic()
        assert running.capture(ID).state == "saved"
        assert time.monotonic() - started < 2
        cam.press_shutter_button()
        running.idle_check()
        assert cam.files == {}
        assert running.store.count() == 2
        assert frames(running, 1) != [None]
    finally:
        watching.set()
        for viewer in viewers:
            viewer.join()


def test_photos_still_work_without_the_live_picture(running, cam):
    cam.mode = "no_preview"
    assert frames(running, 1) == [None]
    assert running.status()["connected"]
    assert running.capture(ID).state == "saved"
