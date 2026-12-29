"""The real Fujifilm camera over USB. Why each workaround exists: docs/superpowers/plans, "Verified on the real X-T3"."""

import logging
import re
import time
from collections.abc import Callable

import gphoto2 as gp

from .camera import CameraError, CameraInfo
from .settings import Exposure

log = logging.getLogger(__name__)

CACHE_SECONDS = 2.5  # libgphoto2 returns remembered property values for about 2 seconds
FIRE_ATTEMPTS = 3
HALF_PRESSED = "512"


class GPhotoCamera:
    simulated = False

    def __init__(self):
        self._camera: gp.Camera | None = None
        self._warnings: list[str] = []
        self._counter_read_at = float("-inf")
        self._previewing = False
        self.exposure = Exposure()

    def connect(self) -> CameraInfo:
        self.close()
        self._camera = self._open()
        self._require_jpeg()
        if self._read("d208") == HALF_PRESSED:
            self._release_shutter()
        return self.apply_exposure()

    def apply_exposure(self) -> CameraInfo:
        self._end_preview()
        # While tethered the camera ignores its dials, so exposure has to come from here.
        settings = {
            "shutterspeed": self.exposure.shutter,
            "f-number": self.exposure.aperture,
            "iso": self.exposure.iso,
            "imagesize": "6240x4160",
            "d359": "3",  # exposure preview off; otherwise the live picture is nearly black
            "liveviewsize": "XGA",  # 1024x768
            "d173": "3",  # a quarter of the bytes of "1", and just as sharp
        }
        for name, value in settings.items():
            try:
                self._write(name, value)
            except gp.GPhoto2Error as error:
                log.warning("could not set %s: %s", name, error)
        time.sleep(CACHE_SECONDS)
        self._warnings = [
            f"The camera did not accept {name} {value}."
            for name, value in settings.items()
            if self._read(name) != value
        ]
        delay = re.search(r"\d+", self._read("capturedelay"))
        if delay and int(delay[0]) > 0:
            self._warnings.append("The camera's self-timer is on. Turn it off.")
        return self.check()

    def check(self) -> CameraInfo:
        self.list_files()
        battery = re.match(r"\d+", self._read("d36b"))
        model = self._call(lambda camera: camera.get_abilities().model)
        return CameraInfo(model, int(battery[0]) if battery else None, self._warnings)

    def preview(self) -> bytes:
        if self._camera is None:
            raise CameraError("offline")
        try:
            self._previewing = True
            file = self._camera.capture_preview()  # must outlive the copy below
            return bytes(memoryview(file.get_data_and_size()))
        except gp.GPhoto2Error as error:
            raise CameraError("no_preview", str(error)) from error

    def fire(self) -> str:
        """Fire once. Tries again only when the camera itself shows that no photo was taken.

        The X-T3 sometimes answers a focus check with nothing, about once in 25 to 50 shots. libgphoto2 then
        gives up before the shutter fires and leaves it half-pressed.
        """
        self._require_jpeg()
        time.sleep(max(0, self._counter_read_at + CACHE_SECONDS - time.monotonic()))
        counter, files = self._evidence()
        for attempt in range(1, FIRE_ATTEMPTS + 1):
            try:
                path = self._camera.capture(gp.GP_CAPTURE_IMAGE)
                return f"{path.folder}/{path.name}"
            except gp.GPhoto2Error as error:
                log.warning("capture attempt %s failed: %s", attempt, error)
            self._end_preview()
            self._release_shutter()
            time.sleep(CACHE_SECONDS)
            counter_now, files_now = self._evidence()
            new = [path for path in files_now if path not in files]
            if new:
                return new[0]
            if counter_now != counter:
                raise CameraError("download_failed", "The shutter fired, but the camera has no file.")
        raise CameraError("not_fired")

    def list_files(self) -> list[str]:
        def read(camera):
            found = []
            for storage in camera.get_storageinfo():
                if storage.type != gp.GP_STORAGEINFO_ST_FIXED_RAM:
                    continue  # a memory card: its photos belong to the owner, and the booth empties what it lists
                listing = camera.folder_list_files(storage.basedir)
                found += [f"{storage.basedir}/{listing.get_name(i)}" for i in range(listing.count())]
            return found

        return self._call(read)

    def download(self, path: str) -> bytes:
        folder, name = path.rsplit("/", 1)

        def read(camera):
            file = camera.file_get(folder, name, gp.GP_FILE_TYPE_NORMAL)  # must outlive the copy below
            return bytes(memoryview(file.get_data_and_size()))

        return self._call(read)

    def delete(self, path: str) -> None:
        folder, name = path.rsplit("/", 1)
        self._call(lambda camera: camera.file_delete(folder, name))

    def close(self) -> None:
        camera, self._camera = self._camera, None
        self._previewing = False
        if camera:
            try:
                camera.exit()
            except gp.GPhoto2Error as error:
                log.debug("disconnect reported %s", error)  # normal for the X-T3 after a capture

    def _end_preview(self) -> None:
        """The X-T3 refuses every setting during its live picture. A new session ends it, in about half a second."""
        if self._previewing:
            self.close()
            self._camera = self._open()

    def _open(self) -> gp.Camera:
        for _ in range(10):  # macOS may hold the camera for a moment
            camera = gp.Camera()
            try:
                camera.init()
                return camera
            except gp.GPhoto2Error as error:
                last = error
            if last.code == gp.GP_ERROR_MODEL_NOT_FOUND:
                break
            time.sleep(0.3)
        raise CameraError("offline", str(last))

    def _call[T](self, action: Callable[[gp.Camera], T]) -> T:
        """Wait out "camera busy". Only for actions that never fire the shutter."""
        if self._camera is None:
            raise CameraError("offline")
        end = time.monotonic() + 10
        while True:
            try:
                return action(self._camera)
            except gp.GPhoto2Error as error:
                if error.code != gp.GP_ERROR_CAMERA_BUSY or time.monotonic() > end:
                    raise CameraError("offline", str(error)) from error
            time.sleep(0.3)

    def _read(self, name: str) -> str:
        return str(self._call(lambda camera: camera.get_single_config(name).get_value()))

    def _write(self, name: str, value: str) -> None:
        widget = self._camera.get_single_config(name)
        widget.set_value(value)
        self._camera.set_single_config(name, widget)

    def _require_jpeg(self) -> None:
        if "RAW" in self._read("imageformat").upper():
            raise CameraError("raw_mode")

    def _evidence(self) -> tuple[str, list[str]]:
        """The camera's shutter count and files: together they show whether a photo was taken."""
        files, counter = self.list_files(), self._read("shuttercounter")
        self._counter_read_at = time.monotonic()
        return counter, files

    def _release_shutter(self) -> None:
        for name, value in (("d208", "4"), ("opcode", "0x100e,0x0,0x0")):
            try:
                self._write(name, value)
            except gp.GPhoto2Error as error:
                log.info("releasing the shutter reported %s", error)  # normal when focus found no lock
