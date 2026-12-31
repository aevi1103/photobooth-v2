"""Takes photos without losing one or firing twice for the same press."""

import logging
import threading
import uuid
from datetime import UTC, date, datetime
from typing import NoReturn

import psycopg

from . import events
from .camera import Camera, CameraError, CameraInfo
from .live import LivePicture
from .settings import Event, Settings, SettingsStore
from .sharing import Sharing
from .store import Photo, PhotoStore, jpeg_size

log = logging.getLogger(__name__)

IDLE_SECONDS = 5
COMPRESS_SECONDS = 1


class BoothError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


class Booth:
    def __init__(self, camera: Camera, store: PhotoStore, sharing: Sharing | None = None):
        self.camera = camera
        self.store = store
        self.sharing = sharing or Sharing(store)
        self._settings_store = SettingsStore(store.root, store.db)
        self.settings = self._settings_store.load()
        self.camera.exposure = self.settings.exposure
        self._keep_old_event()
        self.store.event_id = self.settings.event.id
        self.store.orientation = self.settings.orientation
        self._capturing = threading.Lock()  # one photo at a time; a second press is refused
        self._usb = threading.Lock()  # held for every camera call; a press waits for it
        self._stopping = threading.Event()
        self.live = LivePicture(self._take_preview)
        self._compressing: threading.Thread | None = None
        self._info: CameraInfo | None = None  # None while disconnected
        self._model = ""
        self._last_error: dict | None = None
        self._last_shot: tuple[str, str] | None = None  # photo id and its path, until deleted from the camera
        self._skipped: set[str] = set()  # files on the camera that are not usable photos

    # --- background check ---

    def start(self) -> None:
        threading.Thread(target=self._run, daemon=True, name="camera-check").start()
        threading.Thread(target=self.live.run, args=(self._stopping,), daemon=True, name="live-picture").start()
        threading.Thread(target=self.sharing.run, args=(self._stopping,), daemon=True, name="sharing").start()
        self._compressing = threading.Thread(target=self._compress, daemon=True, name="compress")
        self._compressing.start()

    def stop(self) -> None:
        self._stopping.set()
        self.sharing.wake()
        if self._compressing:
            self._compressing.join()
        with self._usb:
            self.camera.close()

    def _run(self) -> None:
        while not self._stopping.is_set():
            try:
                self.store.sync()
                self.idle_check()
            except Exception:
                log.exception("camera check failed")
            self._stopping.wait(IDLE_SECONDS)

    def _compress(self) -> None:
        while not self._stopping.wait(COMPRESS_SECONDS):
            try:
                self.store.compress_waiting()
            except Exception:
                log.exception("compressing photos failed")

    def idle_check(self) -> None:
        """Reconnect after a drop and collect stranded photos. Never fires."""
        if self._capturing.locked() or not self._usb.acquire(timeout=1):
            return
        try:
            if self._stopping.is_set():
                return
            if self._info is None:
                self._connect()
            else:
                self._info = self.camera.check()
            self._collect()
        except CameraError as error:
            self._disconnected(error)
        except OSError as error:
            self._note("storage_low", f"The photo could not be written to disk: {error}")
        finally:
            self._usb.release()

    def _take_preview(self) -> bytes | None:
        if self._capturing.locked() or self._info is None:
            return None
        with self._usb:
            if self._stopping.is_set() or self._info is None:
                return None
            return self.camera.preview()

    # --- commands ---

    def capture(self, id: str, kind: str = "guest") -> Photo:
        photo = self.store.get(id)
        if photo and photo.state == "saved":
            return photo
        if photo is None and not self.store.has_space():
            self._fail("storage_low", "Storage is almost full. Free some space before taking more photos.")
        if not self._capturing.acquire(blocking=False):
            raise BoothError("busy", "A photo is already being taken.")
        try:
            with self._usb:
                photo = self._capture(id, kind)
            log.info("photo %s saved", id)
            return photo
        except CameraError as error:
            if error.code != "not_fired":
                self._info = None
            self._fail(error.code, str(error))
        except OSError as error:
            self._fail("storage_low", f"The photo could not be written to disk: {error}")
        finally:
            self._capturing.release()

    def reconnect(self) -> None:
        if not self._capturing.acquire(blocking=False):
            raise BoothError("busy", "A photo is being taken.")
        try:
            with self._usb:
                self._connect()
        except CameraError as error:
            self._fail(error.code, str(error))
        finally:
            self._capturing.release()

    def update_settings(self, new: Settings) -> Settings:
        """Saved even while the camera is disconnected; it gets the exposure when it connects.

        The event stays: it is changed with use_event, and staff may send settings from before that.
        """
        if not self._capturing.acquire(blocking=False):
            raise BoothError("busy", "A photo is being taken. Try again.")
        try:
            new = new.model_copy(update={"event": self.settings.event})
            changed = new.exposure != self.settings.exposure
            self._settings_store.save(new, remove_unused_pictures=True)
            self.settings = new
            self.store.orientation = new.orientation
            log.info("settings saved")
            if changed:
                with self._usb:
                    self.camera.exposure = new.exposure
                    if self._info is not None:
                        self._info = self.camera.apply_exposure()
        except CameraError as error:
            self._disconnected(error)
        except psycopg.Error as error:
            log.warning("settings not saved: %s", error)
            self._fail("database", "The database is not answering, so the settings were not saved.")
        finally:
            self._capturing.release()
        return self.settings

    def list_events(self) -> list[dict]:
        photos = self.store.photos_per_event()
        return [
            {**event, "photos": photos[event["id"]], "current": event["id"] == self.settings.event.id}
            for event in events.load(self.store.db)
        ]

    def change_event(self, id: str, details: events.EventDetails) -> None:
        events.change(self.store.db, id, details)
        if id == self.settings.event.id:
            self.use_event(id)

    def use_event(self, id: str) -> None:
        """Guests see this event from now on, and new photos belong to it."""
        found = events.get(self.store.db, id)
        self._switch_event(Event(id=id, title=found["title"], details=found["details"], image=found["image"]))

    def stop_event(self, id: str) -> None:
        """Until another event is used, new photos belong to none."""
        if id == self.settings.event.id:
            self._switch_event(Event())

    def _switch_event(self, event: Event) -> None:
        if not self._capturing.acquire(blocking=False):
            raise BoothError("busy", "A photo is being taken. Try again.")
        try:
            self._save_event(event)
            self.store.event_id = event.id
        finally:
            self._capturing.release()

    def delete_event(self, id: str) -> None:
        if id == self.settings.event.id:
            raise BoothError("event_in_use", "This is the current event. Use another one first.")
        if self.store.photos_per_event()[id]:
            raise BoothError("event_in_use", "This event has photos. Move them to another event first.")
        if self.sharing.is_shared(id):
            raise BoothError("event_in_use", "This event is shared. Turn off sharing in the gallery first.")
        self.store.forget_event(id)
        events.delete(self.store.db, id)

    def move_photos(self, ids: list[str], event_id: str | None) -> None:
        if event_id:
            events.get(self.store.db, event_id)
        self.store.change(ids, event_id=event_id)
        self.sharing.wake()

    def choose_for_cloud(self, ids: list[str], cloud: str) -> None:
        """Photos to upload by hand, or to take out and keep out."""
        self.store.change(ids, cloud=cloud)
        self.sharing.wake()

    def _keep_old_event(self) -> None:
        """Before there was a list, the event was only in the settings."""
        event = self.settings.event
        if event.id or event == Event():
            return
        try:
            details = events.EventDetails(
                title=event.title or "Event", date=date.today(), details=event.details, image=event.image
            )
            self._save_event(event.model_copy(update={"id": events.add(self.store.db, details)}))
        except psycopg.Error as error:
            log.error("the event could not be added to the list: %s", error)

    def _save_event(self, event: Event) -> None:
        settings = self.settings.model_copy(update={"event": event})
        self._settings_store.save(settings)
        self.settings = settings

    def status(self) -> dict:
        """Uses only remembered values, so it answers at once during a capture."""
        info = self._info
        warnings = list(info.warnings) if info else []
        if not self.store.database_ok:
            warnings.append("The database is not answering. Photos are still saved, but settings cannot be changed.")
        return {
            "connected": info is not None,
            "busy": self._capturing.locked(),
            "model": self._model,
            "battery": info.battery if info else None,
            "warnings": warnings,
            "simulated": self.camera.simulated,
            "free_bytes": self.store.free_bytes(),
            "storage_low": not self.store.has_space(),
            "photo_count": self.store.count(),
            "last_error": self._last_error,
        }

    # --- steps; all of these run with the USB lock held ---

    def _capture(self, id: str, kind: str) -> Photo:
        if self._info is None:
            self._connect()
        self._collect()  # from here on, any new file on the camera belongs to this press
        photo = self.store.get(id)
        if photo and photo.state == "saved":
            return photo
        if photo:
            self._lost(id)
        already_there = set(self.camera.list_files())
        self.store.begin(id, kind)
        try:
            path = self.camera.fire()
        except CameraError as error:
            if error.code == "raw_mode":
                raise
            path = self._find_new_file(id, already_there, error)
        self._last_shot = (id, path)
        try:
            photo = self._save(id, path)
        except (CameraError, ValueError) as error:
            log.warning("download of %s failed, reconnecting: %s", path, error)
            photo = self._save_after_reconnect(id, path)
        self._delete(path)
        return photo

    def _find_new_file(self, id: str, already_there: set[str], error: CameraError) -> str:
        """The shutter may have worked even though firing reported an error."""
        if error.code == "offline":
            self._connect()
        new = [path for path in self.camera.list_files() if path not in already_there]
        if not new and error.code == "download_failed":
            self._lost(id)
        if not new:
            raise error
        return new[0]

    def _save(self, id: str, path: str) -> Photo:
        return self.store.save_original(id, self.camera.download(path))

    def _save_after_reconnect(self, id: str, path: str) -> Photo:
        self._connect()  # if this fails, the idle check collects the photo later
        try:
            if path in self.camera.list_files():
                return self._save(id, path)
        except ValueError as error:
            log.error("photo %s is damaged on the camera: %s", id, error)
        self._lost(id)

    def _lost(self, id: str) -> NoReturn:
        self.store.mark_lost(id)
        self._fail("lost", "The photo could not be recovered from the camera.")

    def _collect(self) -> None:
        """Save photos still on the camera: a stranded guest photo, or someone pressing its own button."""
        for path in self.camera.list_files():
            if path in self._skipped:
                continue
            id, last_path = self._last_shot or (None, None)
            try:
                data = self.camera.download(path)
                if path == last_path and self.store.get(id).state == "saved":
                    if self.store.original_path(id).read_bytes() != data:
                        self._save_recovered(data)
                elif path == last_path:
                    self.store.save_original(id, data)
                else:
                    self._save_recovered(data)
            except (CameraError, ValueError) as error:
                if isinstance(error, CameraError) and error.code != "download_failed":
                    raise
                log.warning("leaving %s on the camera: %s", path, error)
                self._skipped.add(path)
                continue
            self._delete(path)

    def _save_recovered(self, data: bytes) -> None:
        jpeg_size(data)  # refuse a video or damaged file before making a record for it
        id = str(uuid.uuid4())
        self.store.begin(id, "recovered")
        self.store.save_original(id, data)

    def _delete(self, path: str) -> None:
        try:
            self.camera.delete(path)
        except CameraError as error:
            log.warning("%s is saved but still on the camera: %s", path, error)
            return
        if self._last_shot and self._last_shot[1] == path:
            self._last_shot = None

    def _connect(self) -> None:
        self._info = None
        self._skipped.clear()
        self.camera.close()
        self._info = self.camera.connect()
        self._model = self._info.model
        log.info("connected to %s", self._model)

    def _disconnected(self, error: CameraError) -> None:
        if self._info is not None or self._last_error is None or self._last_error["code"] != error.code:
            self._note(error.code, str(error))
        self._info = None

    def _note(self, code: str, message: str) -> None:
        log.warning("%s: %s", code, message)
        self._last_error = {"code": code, "message": message, "at": datetime.now(UTC).isoformat()}

    def _fail(self, code: str, message: str) -> NoReturn:
        self._note(code, message)
        raise BoothError(code, message)
