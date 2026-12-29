"""What the booth needs from a camera, and a simulated one for development and tests."""

import io
import time
from dataclasses import dataclass, field
from typing import NoReturn, Protocol

from PIL import Image, ImageDraw, ImageFont

from .settings import Exposure

MESSAGES = {
    "offline": "The camera is not connected.",
    "not_fired": "The camera could not focus or was busy. No photo was taken.",
    "download_failed": "The photo could not be copied from the camera.",
    "raw_mode": "The camera is set to RAW. Set image quality to JPEG Fine.",
}


class CameraError(Exception):
    def __init__(self, code: str, detail: str = ""):
        super().__init__(f"{MESSAGES[code]} {detail}".strip())
        self.code = code


@dataclass
class CameraInfo:
    model: str
    battery: int | None = None
    warnings: list[str] = field(default_factory=list)


class Camera(Protocol):
    simulated: bool
    exposure: Exposure  # sent on every connect

    def connect(self) -> CameraInfo: ...
    def apply_exposure(self) -> CameraInfo:
        """Send a changed exposure now. Never fires."""

    def check(self) -> CameraInfo:
        """Confirm the camera still answers. Never fires."""

    def fire(self) -> str:
        """Take one photo and return its path on the camera."""

    def list_files(self) -> list[str]: ...
    def download(self, path: str) -> bytes: ...
    def delete(self, path: str) -> None: ...
    def close(self) -> None: ...


class SimulatedCamera:
    simulated = True
    MODES = ("ok", "offline", "not_fired", "download_fails_once", "lost", "slow")

    def __init__(self, size: tuple[int, int] = (6240, 4160)):
        self.size = size
        self.mode = "ok"
        self.exposure = Exposure()
        self.exposures_applied = 0
        self.shots_fired = 0
        self.files: dict[str, bytes] = {}
        self._next_file = 1

    def fail(self, code: str) -> NoReturn:
        raise CameraError(code)

    def connect(self) -> CameraInfo:
        return self.check()

    def apply_exposure(self) -> CameraInfo:
        info = self.check()
        self.exposures_applied += 1
        return info

    def check(self) -> CameraInfo:
        self._require_online()
        return CameraInfo("Simulated X-T3", 100)

    def fire(self) -> str:
        self._require_online()
        if self.mode == "not_fired":
            self.fail("not_fired")
        if self.mode == "slow":
            time.sleep(1.5)
        self.shots_fired += 1
        return self.press_shutter_button()

    def press_shutter_button(self) -> str:
        path = f"/store/DSCF{self._next_file:04}.JPG"
        self.files[path] = draw_photo(self._next_file, self.size)
        self._next_file += 1
        return path

    def list_files(self) -> list[str]:
        self._require_online()
        return sorted(self.files)

    def download(self, path: str) -> bytes:
        self._require_online()
        if self.mode == "download_fails_once":
            self.mode = "ok"
            self.fail("download_failed")
        if self.mode == "lost":
            self.files.clear()
            self.fail("download_failed")
        return self.files[path]

    def delete(self, path: str) -> None:
        self._require_online()
        self.files.pop(path, None)

    def close(self) -> None:
        pass

    def _require_online(self) -> None:
        if self.mode == "offline":
            self.fail("offline")


def draw_photo(number: int, size: tuple[int, int]) -> bytes:
    image = Image.merge(
        "RGB",
        [
            Image.linear_gradient("L").resize(size),
            Image.radial_gradient("L").resize(size),
            Image.new("L", size, number * 47 % 256),
        ],
    )
    font = ImageFont.load_default(size[1] // 6)
    ImageDraw.Draw(image).text((size[0] // 2, size[1] // 2), f"Simulated {number}", font=font, fill="white", anchor="mm")
    out = io.BytesIO()
    image.save(out, "JPEG", quality=90)
    return out.getvalue()
