import io
import uuid

import pytest
from PIL import Image

from booth.store import PhotoStore, write_durably

ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11"


def small_jpeg() -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (60, 40), (200, 80, 40)).save(out, "JPEG")
    return out.getvalue()


def test_original_is_byte_identical(store, jpeg):
    store.begin(ID, "guest")
    photo = store.save_original(ID, jpeg)
    assert store.original_path(ID).read_bytes() == jpeg
    assert (photo.state, photo.width, photo.height) == ("saved", 6240, 4160)


def test_rejects_truncated_jpeg(store, jpeg):
    store.begin(ID, "guest")
    with pytest.raises(ValueError):
        store.save_original(ID, jpeg[: len(jpeg) // 2])
    assert store.get(ID).state == "pending"


def test_rejects_other_image_formats(store):
    out = io.BytesIO()
    Image.new("RGB", (60, 40)).save(out, "PNG")
    store.begin(ID, "guest")
    with pytest.raises(ValueError):
        store.save_original(ID, out.getvalue())


def test_power_loss_leftovers_are_not_listed(store, jpeg):
    store.begin(ID, "guest")
    (store.original_path(ID).parent / "original.jpg.tmp").write_bytes(jpeg[:100])
    assert PhotoStore(store.root, store.db).recent(10) == []


def test_a_folder_that_is_not_a_photo_does_not_break_the_start(store):
    (store.root / "photos" / "notes").mkdir()
    (store.root / "photos" / ".DS_Store").write_text("")
    damaged = store.root / "photos" / str(uuid.uuid4())
    damaged.mkdir()
    (damaged / "photo.json").write_text("{")
    (damaged / "original.jpg").write_text("not a photo")
    store.begin(ID, "guest")
    store.save_original(ID, small_jpeg())
    assert [p.id for p in PhotoStore(store.root, store.db).recent(10)] == [ID]


@pytest.mark.parametrize("bad", ["../x", "", "a/b", "not-a-uuid"])
def test_rejects_bad_ids(store, bad):
    with pytest.raises(ValueError):
        store.original_path(bad)


def test_low_space(tmp_path, db):
    assert PhotoStore(tmp_path, db, min_free_bytes=2**62).has_space() is False


def test_filtered_copy_leaves_the_original_alone(store):
    original = small_jpeg()
    store.begin(ID, "guest")
    store.save_original(ID, original)
    photo = store.save_filtered(ID, small_jpeg(), "mono")
    assert photo.filter == "mono"
    assert store.filtered_path(ID).exists()
    assert store.original_path(ID).read_bytes() == original


def test_filtered_copy_needs_a_saved_original(store):
    with pytest.raises(KeyError):
        store.save_filtered(ID, small_jpeg(), "mono")


def test_recent_is_newest_first_and_counts_saved_only(store):
    ids = [str(uuid.uuid4()) for _ in range(3)]
    for id in ids:
        store.begin(id, "guest")
        store.save_original(id, small_jpeg())
    store.begin(str(uuid.uuid4()), "guest")
    lost = str(uuid.uuid4())
    store.begin(lost, "guest")
    store.mark_lost(lost)
    assert [p.id for p in store.recent(2)] == [ids[2], ids[1]]
    assert store.count() == 3
    assert store.get(lost).state == "lost"


def test_power_loss_between_photo_and_record_keeps_the_photo(store):
    store.begin(ID, "guest")
    store.original_path(ID).write_bytes(small_jpeg())
    photo = PhotoStore(store.root, store.db).get(ID)
    assert (photo.state, photo.width) == ("saved", 60)


def test_a_change_by_staff_while_the_filter_is_saved_is_kept(store, monkeypatch):
    store.begin(ID, "guest")
    store.save_original(ID, small_jpeg())

    def write_while_staff_change_it(path, data):
        store.change([ID], cloud="leave-out")
        write_durably(path, data)

    monkeypatch.setattr("booth.store.write_durably", write_while_staff_change_it)
    photo = store.save_filtered(ID, small_jpeg(), "mono")
    assert (photo.filter, photo.cloud) == ("mono", "leave-out")


def test_sending_a_collage_again_changes_nothing(store):
    first = store.save_collage(ID, small_jpeg(), "mono")
    store.change([ID], cloud="leave-out")
    again = store.save_collage(ID, small_jpeg(), "mono")
    assert (again.created_at, again.cloud) == (first.created_at, "leave-out")
