import json

import pytest
from fastapi.testclient import TestClient

from booth.api import create_app, from_env
from booth.camera import SimulatedCamera
from booth.service import Booth
from booth.settings import Exposure, Settings, SettingsStore

SOFT = {
    "id": "custom-0a1b2c3d", "name": "Soft", "brightness": 10, "contrast": -20, "saturation": 5,
    "warmth": 30, "red": 2, "green": 0, "blue": -4, "fade": 15, "vignette": 20, "grain": 0,
    "film": "classic-chrome", "dynamic_range": 400, "chrome": "weak", "wb": "shade", "highlight": -2, "shadow": 1,
    "sharpness": -1, "noise": -4,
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
        "exposure": {"shutter": "1/125", "aperture": "f/5.6", "iso": "200"}, "brightness": 0, "filters": [],
    }  # fmt: skip
    assert body["choices"]["shutter"][0] == "1/30"
    assert body["choices"]["shutter"][-1] == "1/250"  # faster than the flash can follow
    assert "f/5.6" in body["choices"]["aperture"]
    assert "200" in body["choices"]["iso"]


def test_settings_reach_the_camera_and_survive_a_restart(client, cam, store):
    new = {"exposure": {"shutter": "1/60", "aperture": "f/8", "iso": "800"}, "brightness": 25, "filters": [SOFT]}
    assert client.put("/settings", json=new).status_code == 200
    assert cam.exposure == Exposure(shutter="1/60", aperture="f/8", iso="800")
    assert cam.exposures_applied == 1
    restarted = SimulatedCamera((600, 400))
    booth = Booth(restarted, store)
    assert booth.settings.model_dump() == new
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
        {"filters": [SOFT, SOFT]},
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
        "highlight": 0, "shadow": 0, "sharpness": 0, "noise": 0,
    }  # fmt: skip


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
