"""The camera's live picture, taken only while somebody watches it."""

import logging
import threading
import time
from collections.abc import Callable

from .camera import CameraError

log = logging.getLogger(__name__)

WATCHED_SECONDS = 3
PAUSE = 0.002  # lets a photo or a check that waits for the camera go first
WAIT = 0.1


class LivePicture:
    def __init__(self, take: Callable[[], bytes | None]):
        """`take` gives one JPEG, or None while the camera has something better to do."""
        self._take = take
        self._ready = threading.Condition()
        self._frame = b""
        self._watched_at = float("-inf")
        self._failing = False
        self.number = 0

    def next(self, after: int, timeout: float = 1) -> tuple[int, bytes | None]:
        """The newest picture once there is one after `after`, or None if that takes too long."""
        with self._ready:
            self._watched_at = time.monotonic()
            if self._ready.wait_for(lambda: self.number != after, timeout):
                return self.number, self._frame
            return after, None

    def run(self, stopping: threading.Event) -> None:
        while not stopping.is_set():
            stopping.wait(PAUSE if self._step() else WAIT)

    def _step(self) -> bool:
        if time.monotonic() - self._watched_at > WATCHED_SECONDS:
            return False
        try:
            frame = self._take()
        except CameraError as error:
            if not self._failing:
                log.warning("no live picture: %s", error)
            self._failing = True
            return False
        if frame is None:
            return False
        self._failing = False
        with self._ready:
            self._frame = frame
            self.number += 1
            self._ready.notify_all()
        return True
