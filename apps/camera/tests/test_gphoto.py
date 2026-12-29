import gphoto2 as gp
import pytest

from booth import gphoto
from booth.camera import CameraError
from booth.gphoto import GPhotoCamera
from booth.settings import Exposure


class Widget:
    def __init__(self, value):
        self.value = value

    def get_value(self):
        return self.value

    def set_value(self, value):
        self.value = value


class Storage:
    def __init__(self, basedir="/store_1", type=gp.GP_STORAGEINFO_ST_FIXED_RAM):
        self.basedir = basedir
        self.type = type


class Files:
    def __init__(self, names):
        self.names = names

    def count(self):
        return len(self.names)

    def get_name(self, index):
        return self.names[index]


class Path:
    folder = "/store_1"

    def __init__(self, name):
        self.name = name


class FakeXT3:
    """Stands in for gp.Camera. `captures` lists what each capture does: "ok", or (error code, fired, file kept)."""

    def __init__(self):
        self.config = {
            "imageformat": "JPEG Fine", "imagesize": "6240x3512", "shutterspeed": "1/8", "f-number": "f/2.8",
            "iso": "1600", "d359": "1", "d208": "772", "d36b": "85,0,0", "capturedelay": "0",
            "shuttercounter": "100", "opcode": "", "liveviewsize": "VGA", "d173": "1",
        }  # fmt: skip
        self.refused = set()
        self.writes = []
        self.files = []
        self.captures = []
        self.capture_calls = 0
        self.init_errors = []
        self.live = False
        self.errors = []  # raised by the next reads of the storage list

    def init(self):
        if self.init_errors:
            raise gp.GPhoto2Error(self.init_errors.pop(0))
        self.live = False

    def exit(self):
        raise gp.GPhoto2Error(gp.GP_ERROR_CAMERA_BUSY)  # what the X-T3 really does after a capture

    def get_abilities(self):
        return type("Abilities", (), {"model": "Fuji Fujifilm X-T3"})()

    def get_single_config(self, name):
        return Widget(self.config[name])

    def set_single_config(self, name, widget):
        if self.live:  # what the X-T3 really does during its live picture
            raise gp.GPhoto2Error(gp.GP_ERROR_BAD_PARAMETERS)
        self.writes.append((name, widget.value))
        if name not in self.refused:
            self.config[name] = widget.value

    def get_storageinfo(self):
        if self.errors:
            raise gp.GPhoto2Error(self.errors.pop(0))
        return [Storage()]

    def folder_list_files(self, folder):
        return Files(self.files)

    def capture_preview(self):
        self.live = True
        return type("File", (), {"get_data_and_size": lambda self: b"frame"})()

    def capture(self, _):
        self.capture_calls += 1
        outcome = self.captures.pop(0) if self.captures else "ok"
        code, fired, kept = (0, True, True) if outcome == "ok" else outcome
        if fired:
            self.config["shuttercounter"] = str(int(self.config["shuttercounter"]) + 1)
        if kept:
            self.files.append(f"DSCF{self.capture_calls:04}.jpg")
        if code:
            raise gp.GPhoto2Error(code)
        return Path(self.files[-1])


@pytest.fixture
def xt3(monkeypatch):
    fake = FakeXT3()
    monkeypatch.setattr(gphoto.gp, "Camera", lambda: fake)
    monkeypatch.setattr(gphoto.time, "sleep", lambda seconds: None)
    return fake


@pytest.fixture
def camera(xt3):
    camera = GPhotoCamera()
    camera.connect()
    xt3.writes.clear()
    return camera


def code_of(action) -> str:
    with pytest.raises(CameraError) as error:
        action()
    return error.value.code


def test_bundled_library_version():
    assert gp.gp_library_version(gp.GP_VERSION_SHORT)[0] == "2.5.34"


def test_every_connect_applies_the_settings(xt3):
    camera = GPhotoCamera()
    wanted = {"shutterspeed": "1/125", "f-number": "f/5.6", "iso": "200", "imagesize": "6240x4160", "d359": "3",
              "liveviewsize": "XGA", "d173": "3"}  # fmt: skip
    for _ in range(2):
        xt3.writes.clear()
        info = camera.connect()
        assert dict(xt3.writes) == wanted
    assert (info.model, info.battery, info.warnings) == ("Fuji Fujifilm X-T3", 85, [])


def test_exposure_comes_from_the_environment(xt3, monkeypatch):
    monkeypatch.setenv("BOOTH_SHUTTER", "1/160")
    monkeypatch.setenv("BOOTH_APERTURE", "f/8")
    monkeypatch.setenv("BOOTH_ISO", "400")
    GPhotoCamera().connect()
    assert (xt3.config["shutterspeed"], xt3.config["f-number"], xt3.config["iso"]) == ("1/160", "f/8", "400")


def test_a_changed_exposure_is_sent_and_checked(camera, xt3):
    camera.exposure = Exposure(shutter="1/60", aperture="f/1.4", iso="800")
    xt3.refused.add("f-number")
    info = camera.apply_exposure()
    assert (xt3.config["shutterspeed"], xt3.config["iso"]) == ("1/60", "800")
    assert info.warnings == ["The camera did not accept f-number f/1.4."]
    assert xt3.capture_calls == 0


def test_refused_setting_is_a_warning(xt3):
    xt3.refused.add("iso")
    assert any("iso" in warning for warning in GPhotoCamera().connect().warnings)


def test_self_timer_is_a_warning(xt3):
    xt3.config["capturedelay"] = "2"
    assert any("self-timer" in warning for warning in GPhotoCamera().connect().warnings)


def test_unreadable_battery_is_unknown(xt3):
    xt3.config["d36b"] = "?"
    assert GPhotoCamera().connect().battery is None


@pytest.mark.parametrize("error", [gp.GP_ERROR_MODEL_NOT_FOUND, gp.GP_ERROR_IO_USB_CLAIM, gp.GP_ERROR_IO])
def test_no_connection_is_offline(xt3, error):
    xt3.init_errors = [error] * 100
    assert code_of(GPhotoCamera().connect) == "offline"


def test_connect_waits_for_macos_to_let_go(xt3):
    xt3.init_errors = [gp.GP_ERROR_IO_USB_CLAIM]
    assert GPhotoCamera().connect().model


def test_everything_is_offline_before_connecting():
    camera = GPhotoCamera()
    assert code_of(camera.list_files) == code_of(camera.fire) == code_of(camera.check) == "offline"
    camera.close()


@pytest.mark.parametrize("error", [gp.GP_ERROR, gp.GP_ERROR_IO, gp.GP_ERROR_MODEL_NOT_FOUND])
def test_unplugged_is_offline(camera, xt3, error):
    xt3.errors = [error]
    assert code_of(camera.check) == "offline"


def test_busy_is_waited_out(camera, xt3):
    xt3.errors = [gp.GP_ERROR_CAMERA_BUSY] * 3
    assert camera.list_files() == []


@pytest.mark.parametrize("value", ["RAW", "RAW + JPEG Fine"])
def test_raw_is_refused_before_firing(camera, xt3, value):
    xt3.config["imageformat"] = value
    assert code_of(camera.fire) == "raw_mode"
    assert xt3.capture_calls == 0


def test_fire_returns_the_path(camera):
    assert camera.fire() == "/store_1/DSCF0001.jpg"


@pytest.mark.parametrize("error", [gp.GP_ERROR, gp.GP_ERROR_IO, gp.GP_ERROR_CAMERA_BUSY])
def test_failed_focus_releases_the_shutter_and_tries_again(camera, xt3, error):
    xt3.captures = [(error, False, False), "ok"]
    assert camera.fire() == "/store_1/DSCF0002.jpg"
    assert xt3.writes == [("d208", "4"), ("opcode", "0x100e,0x0,0x0")]


def test_gives_up_when_nothing_ever_fires(camera, xt3):
    xt3.captures = [(gp.GP_ERROR, False, False)] * 10
    assert code_of(camera.fire) == "not_fired"
    assert xt3.capture_calls == 3
    assert xt3.writes[-1] == ("opcode", "0x100e,0x0,0x0")


def test_error_after_the_shutter_returns_the_photo_without_firing_again(camera, xt3):
    xt3.captures = [(gp.GP_ERROR_IO, True, True)]
    assert camera.fire() == "/store_1/DSCF0001.jpg"
    assert xt3.capture_calls == 1


def test_shutter_fired_without_a_file_is_never_repeated(camera, xt3):
    xt3.captures = [(gp.GP_ERROR_IO, True, False)]
    assert code_of(camera.fire) == "download_failed"
    assert xt3.capture_calls == 1


def test_unplugged_during_capture_is_offline(camera, xt3):
    xt3.captures = [(gp.GP_ERROR_IO, False, False)]
    capture = xt3.capture

    def unplug(kind):
        xt3.errors = [gp.GP_ERROR_IO] * 10
        return capture(kind)

    xt3.capture = unplug
    assert code_of(camera.fire) == "offline"
    assert xt3.capture_calls == 1


def test_counter_is_never_read_from_the_two_second_cache(camera, monkeypatch):
    slept = []
    monkeypatch.setattr(gphoto.time, "sleep", slept.append)
    camera.fire()
    camera.fire()
    assert sum(slept) == pytest.approx(2.5, abs=0.2)


def test_connect_frees_a_shutter_left_half_pressed(xt3):
    xt3.config["d208"] = "512"
    GPhotoCamera().connect()
    assert xt3.writes[:2] == [("d208", "4"), ("opcode", "0x100e,0x0,0x0")]


def test_memory_card_photos_are_never_touched(camera, xt3, monkeypatch):
    card = Storage("/card", gp.GP_STORAGEINFO_ST_REMOVABLE_RAM)
    monkeypatch.setattr(xt3, "get_storageinfo", lambda: [Storage(), card])
    xt3.files = ["a.jpg"]
    assert camera.list_files() == ["/store_1/a.jpg"]


def test_a_changed_exposure_is_accepted_during_the_live_picture(camera, xt3):
    assert camera.preview() == b"frame"
    camera.exposure = Exposure(shutter="1/60", aperture="f/4", iso="800")
    assert camera.apply_exposure().warnings == []
    assert xt3.config["shutterspeed"] == "1/60"


def test_the_shutter_button_is_released_after_a_failed_shot_during_the_live_picture(camera, xt3):
    camera.preview()
    xt3.captures = [(gp.GP_ERROR_CAMERA_BUSY, False, False)]
    camera.fire()
    assert ("d208", "4") in xt3.writes
