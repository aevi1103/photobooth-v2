import io
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from psycopg.types.json import Jsonb

from booth.api import create_app, from_env
from booth.camera import SimulatedCamera
from booth.service import Booth
from booth.settings import Exposure, Settings, SettingsStore, Theme

ID = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11"
SOFT = {
    "id": "custom-0a1b2c3d", "name": "Soft", "brightness": 10, "contrast": -20, "saturation": 5,
    "warmth": 30, "red": 2, "green": 0, "blue": -4, "fade": 15, "vignette": 20, "grain": 0,
    "film": "classic-chrome", "dynamic_range": 400, "chrome": "weak", "wb": "shade", "highlight": -2, "shadow": 1,
    "sharpness": -1, "noise": -4, "glare": 60, "chrome_blue": "strong", "clarity": -5, "grain_size": "small",
}  # fmt: skip


@pytest.fixture
def cam():
    return SimulatedCamera((600, 400))


@pytest.fixture
def booth(cam, store):
    booth = Booth(cam, store)
    booth.idle_check()
    return booth


@pytest.fixture
def client(booth):
    # Not entered as a context manager, so the background check does not run.
    return TestClient(create_app(booth), base_url="http://localhost")


def current(client) -> dict:
    return client.get("/settings").json()["settings"]


def test_defaults_and_choices(client):
    body = client.get("/settings").json()
    assert body["settings"] == {
        "exposure": {"shutter": "1/125", "aperture": "f/5.6", "iso": "200"}, "brightness": 0, "countdown": 3,
        "orientation": "landscape",
        "collage": {"enabled": False, "polaroid": False, "polaroid_color": "#ffffff", "photos": 3, "full": False, "columns": 0, "design": "plain", "border": 3, "gap": 2, "title": "", "title_font": "theme",
                    "title_on_top": False, "subtitle": "", "subtitle_font": "caveat", "text_size": 100, "color": "#ffffff", "background": None, "framed": False,
                    "frame": None},
        "filters": [], "hidden": [], "default_filter": "none",
        "event": {"id": None, "title": "", "details": "", "image": None}, "theme": {
            "color": "default", "mode": "dark", "heading_font": "figtree", "body_font": "inter", "radius": "medium",
            "text_size": "medium",
        },
    }  # fmt: skip
    assert body["choices"]["shutter"][0] == "1/30"
    assert body["choices"]["shutter"][-1] == "1/250"  # faster than the flash can follow
    assert "f/5.6" in body["choices"]["aperture"]
    assert "200" in body["choices"]["iso"]


def test_settings_reach_the_camera_and_survive_a_restart(client, cam, store):
    new = {
        "exposure": {"shutter": "1/60", "aperture": "f/8", "iso": "800"}, "brightness": 25, "countdown": 10,
        "orientation": "portrait-left",
        "collage": {"enabled": True, "polaroid": True, "polaroid_color": "#c70036", "photos": 12, "full": True, "columns": 4, "design": "polaroid", "border": 8, "gap": 0, "title": "Karla", "title_font": "great-vibes",
                    "title_on_top": True, "subtitle": "Will you be my bridesmaid?", "subtitle_font": "lora", "text_size": 150, "color": "#000000", "background": None, "framed": False,
                    "frame": None},
        "filters": [SOFT], "hidden": ["mono"], "default_filter": SOFT["id"],
        "theme": {
            "color": "#c70036", "mode": "light", "heading_font": "great-vibes", "body_font": "lora", "radius": "none",
            "text_size": "extra-large",
        },
    }  # fmt: skip
    assert client.put("/settings", json=new).status_code == 200
    assert cam.exposure == Exposure(shutter="1/60", aperture="f/8", iso="800")
    assert cam.exposures_applied == 1
    restarted = SimulatedCamera((600, 400))
    booth = Booth(restarted, store)
    assert booth.settings.model_dump(exclude={"event"}) == new
    assert restarted.exposure.iso == "800"


def test_a_new_filter_does_not_touch_the_camera(client, cam):
    cam.mode = "offline"
    assert client.put("/settings", json={**current(client), "filters": [SOFT]}).status_code == 200
    assert cam.exposures_applied == 0
    assert current(client)["filters"] == [SOFT]


def test_exposure_chosen_while_disconnected_is_kept(client, cam, booth):
    cam.mode = "offline"
    booth.idle_check()
    new = {**current(client), "exposure": {"shutter": "1/60", "aperture": "f/8", "iso": "400"}}
    assert client.put("/settings", json=new).status_code == 200
    assert cam.exposure.iso == "400"


def test_unplugged_while_applying_shows_as_disconnected(client, cam):
    cam.mode = "offline"
    new = {**current(client), "exposure": {"shutter": "1/60", "aperture": "f/8", "iso": "400"}}
    assert client.put("/settings", json=new).status_code == 200
    assert client.get("/status").json()["connected"] is False


def test_exposure_cannot_change_during_a_photo(client, booth):
    new = {**current(client), "exposure": {"shutter": "1/60", "aperture": "f/8", "iso": "400"}}
    with booth._capturing:
        assert client.put("/settings", json=new).status_code == 409
    assert current(client)["exposure"]["iso"] == "200"


@pytest.mark.parametrize(
    "change",
    [
        {"exposure": {"shutter": "1/8000", "aperture": "f/8", "iso": "400"}},
        {"exposure": {"shutter": "1/60", "aperture": "f/8", "iso": "-1"}},
        {"brightness": 101},
        {"filters": [{**SOFT, "id": "mono"}]},
        {"filters": [{**SOFT, "name": "  "}]},
        {"filters": [{**SOFT, "name": "x" * 19}]},
        {"filters": [{**SOFT, "contrast": 1000}]},
        {"filters": [{**SOFT, "red": 10}]},
        {"filters": [{**SOFT, "film": "kodachrome"}]},
        {"filters": [{**SOFT, "dynamic_range": 300}]},
        {"filters": [{**SOFT, "chrome": "maximum"}]},
        {"filters": [{**SOFT, "wb": "candle"}]},
        {"filters": [{**SOFT, "highlight": -3}]},
        {"filters": [{**SOFT, "shadow": 5}]},
        {"filters": [{**SOFT, "sharpness": 5}]},
        {"filters": [{**SOFT, "noise": -5}]},
        {"filters": [{**SOFT, "clarity": 6}]},
        {"filters": [{**SOFT, "chrome_blue": "maximum"}]},
        {"filters": [{**SOFT, "grain_size": "huge"}]},
        {"filters": [SOFT, SOFT]},
        {"hidden": ["none"]},  # the original photo is always offered
        {"hidden": ["../status"]},
        {"default_filter": "../status"},
        {"default_filter": None},
        {"event": {"title": "x" * 61}},
        {"event": {"details": "x" * 201}},
        {"event": {"image": "../status"}},
        {"countdown": 2},
        {"collage": {"photos": 1}},
        {"collage": {"photos": 5}},
        {"collage": {"gap": 9}},
        {"collage": {"title": "x" * 61}},
        {"collage": {"subtitle": "x" * 81}},
        {"collage": {"title_font": "comic-sans"}},
        {"collage": {"subtitle_font": "theme"}},
        {"collage": {"text_size": 49}},
        {"collage": {"text_size": 151}},
        {"collage": {"photos": 13, "full": True}},
        {"collage": {"full": True, "columns": 5}},
        {"collage": {"design": "baroque"}},
        {"collage": {"border": 9}},
        {"collage": {"color": "white"}},
        {"collage": {"polaroid_color": "white"}},
        {"collage": {"background": "../status"}},
        {"collage": {"frame": {"image": "../status", "boxes": 6, "photos": 6}}},
        {"collage": {"frame": {"image": ID, "boxes": 6, "photos": 7}}},
        {"collage": {"frame": {"image": ID, "boxes": 6, "photos": 0}}},
        {"collage": {"frame": {"image": ID, "boxes": 13, "photos": 6}}},
        {"collage": {"frame": {"image": ID, "boxes": 6, "photos": 6, "orientation": "upside-down"}}},
        {"countdown": 11},
        {"countdown": 3.5},
        {"theme": {"color": "beige"}},
        {"theme": {"color": "#fff"}},
        {"theme": {"color": "#c70036;"}},
        {"theme": {"mode": "dim"}},
        {"theme": {"heading_font": "comic-sans"}},
        {"theme": {"body_font": "great-vibes"}},  # a script font is not readable as small text
        {"theme": {"radius": "huge"}},
        {"theme": {"text_size": "huge"}},
        {"filters": [{**SOFT, "id": f"custom-{i:08}"} for i in range(21)]},
    ],
)
def test_refuses_bad_settings(client, change):
    before = current(client)
    assert client.put("/settings", json={**before, **change}).status_code == 422
    assert current(client) == before


def test_takes_20_filters_with_long_names_and_black_and_white_film(client):
    films = ["acros-ye", "acros-r", "acros-g", "monochrome-ye", "monochrome-r", "monochrome-g"]
    filters = [{**SOFT, "id": f"custom-{i:08}", "name": "Vintage Kodachrome", "film": films[i % 6]} for i in range(20)]
    assert client.put("/settings", json={**current(client), "filters": filters}).status_code == 200
    assert current(client)["filters"] == filters


def test_filters_saved_before_the_recipe_settings_still_load(store):
    first = ("id", "name", "brightness", "contrast", "saturation", "warmth", "fade", "vignette", "grain")
    old = {key: SOFT[key] for key in first}
    (store.root / "settings.json").write_text(json.dumps({"filters": [old]}))
    [loaded] = SettingsStore(store.root, store.db).load().filters
    assert loaded.model_dump() == {
        **old, "red": 0, "green": 0, "blue": 0, "film": "as-shot", "dynamic_range": 100, "chrome": "off", "wb": "auto",
        "highlight": 0, "shadow": 0, "sharpness": 0, "noise": 0, "glare": 0, "chrome_blue": "off", "clarity": 0,
        "grain_size": "large",
    }  # fmt: skip


def test_the_filters_to_install_have_every_setting(client):
    """The install script checks that the booth gives back exactly what it sent."""
    new = json.loads((Path(__file__).parents[3] / "scripts/filters.json").read_text())
    assert client.put("/settings", json={**current(client), **new}).status_code == 200
    assert {key: current(client)[key] for key in new} == new


def test_settings_file_from_before_the_database_is_imported_once(store):
    file = store.root / "settings.json"
    file.write_text(json.dumps({"brightness": 30}))
    assert SettingsStore(store.root, store.db).load().brightness == 30
    file.write_text(json.dumps({"brightness": 60}))
    assert SettingsStore(store.root, store.db).load().brightness == 30


def test_damaged_settings_in_the_database_never_stop_the_booth(store):
    store.db.run("""INSERT INTO settings (value) VALUES ('{"brightness": 900}')""")
    assert SettingsStore(store.root, store.db).load() == Settings()


@pytest.mark.parametrize("damaged", ["{", '{"brightness": 900}'])
def test_a_damaged_file_never_stops_the_booth(store, damaged):
    (store.root / "settings.json").write_text(damaged)
    assert SettingsStore(store.root, store.db).load() == Settings()


def test_env_sets_the_first_exposure_until_staff_save(monkeypatch, tmp_path, db):
    monkeypatch.setenv("BOOTH_ISO", "400")
    store = SettingsStore(tmp_path, db)
    assert store.load().exposure.iso == "400"
    store.save(Settings(exposure=Exposure(shutter="1/60", aperture="f/8", iso="800")))
    assert store.load().exposure.iso == "800"
    assert not (tmp_path / "settings.json").exists()


def test_env_exposure_that_cannot_work_stops_the_start(monkeypatch, tmp_path, db):
    monkeypatch.setenv("DATABASE_URL", db.url)
    monkeypatch.setenv("BOOTH_DATA", str(tmp_path))
    monkeypatch.setenv("BOOTH_SHUTTER", "1/500")
    with pytest.raises(SystemExit, match="BOOTH_SHUTTER"):
        from_env()


def test_a_photo_can_be_saved_with_a_custom_filter(client):
    id = "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11"
    client.post("/capture", json={"id": id})
    original = client.get(f"/photos/{id}/original").content
    saved = client.put(f"/photos/{id}/filtered?filter=custom-0a1b2c3d", content=original)
    assert saved.json()["filter"] == "custom-0a1b2c3d"


def picture(size=(3000, 1500), mode="RGB", format="JPEG") -> bytes:
    out = io.BytesIO()
    Image.new(mode, size).save(out, format)
    return out.getvalue()


def upload(client, data) -> str:
    response = client.post("/event-images", content=data)
    assert response.status_code == 200
    return response.json()["id"]


def event_with(client, image) -> str:
    event = {"title": "Ana & Ben", "date": "2027-01-10", "image": image}
    id = client.post("/events", json=event).json()["id"]
    assert client.put(f"/events/{id}/current").status_code == 200
    return id


def test_an_event_image_is_made_smaller_and_keeps_its_transparency(client):
    image = client.get(f"/event-images/{upload(client, picture())}")
    assert image.headers["content-type"] == "image/webp"
    with Image.open(io.BytesIO(image.content)) as small:
        assert small.size == (1920, 960)
    logo = client.get(f"/event-images/{upload(client, picture((300, 200), 'RGBA', 'PNG'))}")
    with Image.open(io.BytesIO(logo.content)) as small:
        assert (small.size, small.mode) == ((300, 200), "RGBA")


def test_saving_removes_event_images_that_are_no_longer_used(client):
    first, second = upload(client, picture()), upload(client, picture())
    id = event_with(client, first)
    assert client.get(f"/event-images/{first}").status_code == 200
    client.put("/settings", json=current(client))
    assert client.get(f"/event-images/{second}").status_code == 404
    assert client.put(f"/events/{id}", json={"title": "Ana & Ben", "date": "2027-01-10"}).status_code == 200
    client.put("/settings", json=current(client))
    assert client.get(f"/event-images/{first}").status_code == 404


def test_a_frame_that_is_not_saved_yet_survives_a_switch_of_events(client):
    draft = {**current(client), "collage": {"frame": {"image": upload(client, picture()), "boxes": 1, "photos": 1}}}
    event_with(client, None)
    frame = client.put("/settings", json=draft).json()["collage"]["frame"]
    assert client.get(f"/event-images/{frame['image']}").status_code == 200


def test_the_event_image_and_the_collage_background_are_both_kept(client):
    background = upload(client, picture())
    new = {**current(client), "collage": {"background": background}}
    client.put("/settings", json=new)
    image = upload(client, picture())
    event_with(client, image)
    unused = upload(client, picture())
    assert client.put("/settings", json=new).json()["collage"]["background"] == background
    assert [client.get(f"/event-images/{id}").status_code for id in (image, background, unused)] == [200, 200, 404]
    assert client.get(f"/event-images/{background}").status_code == 200
    without = {**current(client), "collage": {"background": None}}
    assert client.put("/settings", json=without).status_code == 200
    assert [client.get(f"/event-images/{id}").status_code for id in (image, background)] == [200, 404]


def test_a_collage_frame_is_kept_until_it_is_no_longer_used(client):
    frame = {"image": upload(client, picture((400, 600), "RGBA", "PNG")), "boxes": 6, "photos": 3}
    saved = client.put("/settings", json={**current(client), "collage": {"framed": True, "frame": frame}})
    assert saved.json()["collage"]["frame"] == {**frame, "orientation": "auto"}
    assert client.get(f"/event-images/{frame['image']}").status_code == 200
    assert client.put("/settings", json={**current(client), "collage": {"frame": None}}).status_code == 200
    assert client.get(f"/event-images/{frame['image']}").status_code == 404


def test_a_picture_for_prints_stays_larger(client):
    id = client.post("/event-images?large=true", content=picture((6000, 4000))).json()["id"]
    with Image.open(io.BytesIO(client.get(f"/event-images/{id}").content)) as large:
        assert large.size == (3600, 2400)


@pytest.mark.parametrize("data", [b"", b"not a picture", picture()[:200], picture(format="GIF")])
def test_refuses_an_event_image_it_cannot_use(client, data):
    assert client.post("/event-images", content=data).status_code == 415


def test_refuses_an_event_image_that_is_too_large(client, monkeypatch):
    monkeypatch.setattr("booth.api.MAX_UPLOAD", 100)
    assert client.post("/event-images", content=picture()).status_code == 413


def test_one_unusable_value_does_not_reset_the_other_settings(store):
    saved = Settings(countdown=7).model_dump()
    saved["theme"]["heading_font"] = "from-a-newer-version"
    store.db.run("INSERT INTO settings (value) VALUES (%s)", (Jsonb(saved),))
    loaded = SettingsStore(store.root, store.db).load()
    assert (loaded.countdown, loaded.theme) == (7, Theme())
