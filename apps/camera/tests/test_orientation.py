"""Upright photos: the middle of a level camera's picture, or the whole picture of a camera mounted on its side."""

import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from booth.api import create_app
from booth.camera import SimulatedCamera
from booth.service import Booth
from booth.store import PhotoStore

ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11"
OTHER = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a12"
RED, GREEN, BLUE, YELLOW = (220, 30, 30), (30, 180, 30), (30, 30, 220), (220, 220, 30)
UPRIGHT = ["portrait", "portrait-left", "portrait-right"]


def corners_jpeg(size=(600, 400), on_its_side=False) -> bytes:
    """Red top left, green top right, blue bottom left, yellow bottom right."""
    image = Image.new("RGB", (2, 2))
    image.putdata([RED, GREEN, BLUE, YELLOW])
    out = io.BytesIO()
    exif = Image.Exif()
    if on_its_side:
        exif[0x0112] = 6  # what a camera may write then; the staff's choice decides instead
    image.resize(size, Image.Resampling.NEAREST).save(out, "JPEG", quality=95, exif=exif)
    return out.getvalue()


def opened(data: bytes) -> Image.Image:
    image = Image.open(io.BytesIO(data))
    image.load()
    return image


def corners(image: Image.Image) -> list[tuple[int, int, int]]:
    """The nearest of the four colors in each corner, in the order of corners_jpeg."""
    w, h = image.size
    pixels = [image.getpixel(at) for at in ((w // 8, h // 8), (w * 7 // 8, h // 8), (w // 8, h * 7 // 8), (w * 7 // 8, h * 7 // 8))]  # fmt: skip
    return [
        min((RED, GREEN, BLUE, YELLOW), key=lambda c: sum(abs(a - b) for a, b in zip(c, pixel, strict=True)))
        for pixel in pixels
    ]


@pytest.fixture
def booth(store):
    booth = Booth(SimulatedCamera((600, 400)), store)
    booth.idle_check()
    return booth


@pytest.fixture
def client(booth):
    # Not entered as a context manager, so nothing is compressed in the background.
    return TestClient(create_app(booth), base_url="http://localhost")


def choose(client, orientation: str):
    settings = client.get("/settings").json()["settings"]
    return client.put("/settings", json={**settings, "orientation": orientation})


@pytest.mark.parametrize(
    "orientation,size,expected",
    [
        ("landscape", (600, 400), [RED, GREEN, BLUE, YELLOW]),
        ("portrait", (267, 400), [RED, GREEN, BLUE, YELLOW]),
        ("portrait-left", (400, 600), [GREEN, YELLOW, RED, BLUE]),
        ("portrait-right", (400, 600), [BLUE, RED, YELLOW, GREEN]),
    ],
)
def test_a_photo_stands_upright_everywhere(store, client, orientation, size, expected):
    taken = corners_jpeg(on_its_side=orientation != "landscape")
    store.orientation = orientation
    store.begin(ID, "guest")
    photo = store.save_original(ID, taken)
    assert (photo.width, photo.height) == size
    assert store.original_path(ID).read_bytes() == taken

    original = opened(client.get(f"/photos/{ID}/original").content)
    assert (original.size, corners(original)) == (size, expected)
    if orientation != "landscape":
        assert 0x0112 not in original.getexif()  # or a browser turns it once more

    for _ in ("from the original", "from the compressed copy"):
        thumbnail = opened(client.get(f"/photos/{ID}/thumbnail").content)
        assert (thumbnail.width < thumbnail.height) == (orientation != "landscape")
        assert corners(thumbnail) == expected
        store.compress_waiting()
    if orientation != "landscape":
        copy = opened(store.image(ID))
        assert (copy.size, corners(copy)) == (size, expected)


def test_a_full_size_crop_fills_a_print_at_600_dpi(store, jpeg):
    store.orientation = "portrait"
    store.begin(ID, "guest")
    photo = store.save_original(ID, jpeg)
    assert (photo.width, photo.height) == (2773, 4160)
    store.compress_waiting()
    assert opened(store.image(ID)).size == (2400, 3600)


@pytest.mark.parametrize("orientation", UPRIGHT)
def test_the_setting_reaches_new_photos_and_survives_a_restart(store, client, orientation):
    assert choose(client, orientation).status_code == 200
    photo = client.post("/capture", json={"id": ID}).json()
    assert photo["orientation"] == orientation
    assert photo["width"] < photo["height"]
    restarted = Booth(SimulatedCamera((600, 400)), PhotoStore(store.root, store.db))
    assert restarted.store.get(ID).orientation == orientation
    assert restarted.store.orientation == orientation


def test_a_new_setting_leaves_older_photos_alone(client):
    client.post("/capture", json={"id": ID})
    before = client.get(f"/photos/{ID}/original").content
    choose(client, "portrait")
    client.post("/capture", json={"id": OTHER})
    choose(client, "landscape")
    assert client.get(f"/photos/{ID}/original").content == before
    assert opened(client.get(f"/photos/{OTHER}/original").content).size == (267, 400)


def test_a_collage_is_never_turned(store, client):
    choose(client, "portrait-left")
    client.put(f"/collages/{ID}?filter=none", content=corners_jpeg())
    assert client.get(f"/photos/{ID}/original").content == corners_jpeg()


def test_a_photo_found_after_a_power_cut_is_upright(store):
    store.orientation = "portrait"
    store.begin(ID, "guest")
    store.original_path(ID).write_bytes(corners_jpeg())
    photo = PhotoStore(store.root, store.db).get(ID)
    assert (photo.state, photo.width, photo.height) == ("saved", 267, 400)


def test_refuses_an_unknown_orientation(client):
    assert choose(client, "upside-down").status_code == 422
