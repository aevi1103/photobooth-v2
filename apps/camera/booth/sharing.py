"""Keeps the online copy equal to what staff share. Runs beside the booth: guests never wait for the internet.

Online are the filtered guest photos and collages of an event with a working link, single photos with a working link
(each guest gets one for the finished picture), and photos that staff uploaded by hand. Other photos of this booth are removed again. Photos it does not know are left
alone: they may belong to a second booth.
"""

import hashlib
import io
import json
import logging
import secrets
import threading
import time
import uuid
from datetime import UTC, datetime, timedelta
from typing import NamedTuple

import psycopg
from PIL import Image

from . import events
from .cloud import Cloud, CloudError
from .store import Photo, PhotoStore, write_durably

log = logging.getLogger(__name__)

SYNC_SECONDS = 10
CHECK_PHOTOS_SECONDS = 600  # the list of online photos is long, so it is not read every time
PHOTO_LINK_DAYS = 7
GUEST_LINK_HOURS = 24  # once it is opened, see startClock in apps/gallery
THUMBNAIL = 640


class Linked(NamedTuple):
    """What the working links show, by id."""

    events: set[str]
    by_staff: set[str]
    by_guests: set[str]


class SharingError(Exception):
    pass


def file_names(id: str) -> list[str]:
    return [f"{id}.jpg", f"{id}-small.jpg"]


def thumbnail(jpeg: bytes) -> bytes:
    out = io.BytesIO()
    with Image.open(io.BytesIO(jpeg)) as image:
        image.draft("RGB", (THUMBNAIL, THUMBNAIL))
        image.thumbnail((THUMBNAIL, THUMBNAIL))
        image.convert("RGB").save(out, "JPEG", quality=80)
    return out.getvalue()


class Sharing:
    def __init__(self, store: PhotoStore, cloud: Cloud | None = None, gallery_url: str = ""):
        self.store = store
        self.cloud = cloud
        self.gallery_url = gallery_url.rstrip("/")
        self.online = False
        self.error: str | None = None
        self._last_failure: str | None = None
        self._lock = threading.Lock()  # held for each step, so a new link cannot get lost between two of them
        self._wake = threading.Event()
        self._names: dict[str, str] = {}  # event names that are online
        self._photos_checked = -CHECK_PHOTOS_SECONDS
        self._refused: dict[str, dict] = {}  # what was not taken online; tried again once it changes, or later
        self._file = store.root / "sharing.json"
        self._links: list[dict] = []
        self._online_photos: dict[str, dict] = {}
        self._load()

    # --- for staff ---

    def status(self) -> dict:
        shares = [
            {"event_id": link["event_id"], "expires_at": link["expires_at"], "opened": bool(link["opened_at"])}
            for link in self._working_links()
            if link["event_id"]
        ]
        return {
            "configured": self.cloud is not None,
            "online": self.online,
            "error": self.error,
            "shares": shares,
            "photos": self._photo_states() if self.cloud else {},
        }

    def is_shared(self, event_id: str) -> bool:
        return any(link["event_id"] == event_id for link in self._working_links())

    def share_event(self, id: str, days: int) -> str:
        """The address for the customer. An earlier link to this event stops working."""
        name = events.get(self.store.db, id)["title"]
        with self._lock:
            old = [link["id"] for link in self._links if link["event_id"] == id]
            self._try(lambda cloud: cloud.save_event(id, name))
            self._names[id] = name
            url = self._add_link(days, event_id=id, one_time=True)
            if old:
                self._delete_links(old)
        self.wake()
        return url

    def stop_sharing(self, event_id: str) -> None:
        with self._lock:
            ids = [link["id"] for link in self._links if link["event_id"] == event_id]
            if ids:
                self._delete_links(ids)
        self.wake()

    def share_photo(self, id: str) -> str:
        """The address of one photo, for any number of phones. The photo is online when this returns."""
        photo = self.store.get(id)
        if photo is None or photo.state != "saved":
            raise KeyError(id)
        if self.store.image(id) is None:
            raise SharingError("The photo is still being saved. Try again in a moment.")
        with self._lock:
            url = self._add_link(PHOTO_LINK_DAYS, photo_id=id, one_time=False)
            try:
                self._sync_photo(photo)
            except (CloudError, OSError, psycopg.Error) as error:
                raise SharingError("The photo could not be uploaded. Try again.") from error
        return url

    # --- for guests ---

    def guest_link(self, id: str) -> str | None:
        """The address of a finished picture, which uploads in the background. None if there is nothing to show.

        Without the lock, so a guest never waits for an upload. If a running round misses the link, the next one reads it.
        """
        photo = self.store.get(id)
        if not self.online or photo is None or not self._is_finished(photo):
            return None
        try:
            url = self._add_link(PHOTO_LINK_DAYS, photo_id=id, one_time=False, open_hours=GUEST_LINK_HOURS)
        except SharingError:
            return None
        self.wake()
        return url

    def wake(self) -> None:
        self._wake.set()

    # --- background ---

    def run(self, stopping: threading.Event) -> None:
        if not self.cloud:
            return
        while not stopping.is_set():
            try:
                self.sync(stopping)
            except Exception:
                log.exception("sharing photos failed")
            self._wake.wait(SYNC_SECONDS)
            self._wake.clear()
        self.cloud.close()

    def sync(self, stopping: threading.Event | None = None) -> None:
        try:
            with self._lock:
                self._read_cloud()
                self._save_names()
            linked = self._linked()
            for photo in self.store.recent():
                if stopping and stopping.is_set():
                    return
                if photo.id not in self._refused and self._wanted(photo, linked) == self._online_photos.get(photo.id):
                    continue
                with self._lock:
                    self._sync_or_skip(photo)
        except CloudError as error:
            self._failed(error)
        except psycopg.OperationalError as error:
            log.warning("sharing waits for the database: %s", error)
        self._save()

    def _read_cloud(self) -> None:
        self._links = self.cloud.links()
        if time.monotonic() - self._photos_checked >= CHECK_PHOTOS_SECONDS:
            self._online_photos = {row["id"]: self._comparable(row) for row in self.cloud.photos()}
            self._photos_checked = time.monotonic()
            self._refused.clear()
        if not self.online:
            log.info("sharing is online")
        self.online = True
        self._last_failure = None
        if not self._refused:
            self.error = None

    def _save_names(self) -> None:
        """After staff rename an event that is shared."""
        for event in events.load(self.store.db):
            if self.is_shared(event["id"]) and self._names.get(event["id"]) != event["title"]:
                self.cloud.save_event(event["id"], event["title"])
                self._names[event["id"]] = event["title"]

    def _sync_or_skip(self, photo: Photo) -> None:
        photo = self.store.get(photo.id)  # staff may have changed it since the round began
        wanted = self._wanted(photo)
        if photo.id in self._refused and self._refused[photo.id] == wanted:
            return
        try:
            self._sync_photo(photo)
            self._refused.pop(photo.id, None)
        except CloudError as error:
            if not error.refused:
                raise
            log.error("photo %s was refused online: %s", photo.id, error)
            self.error = "Some photos were refused online. The online storage may be full."
            self._refused[photo.id] = wanted
        except (OSError, ValueError) as error:
            log.error("photo %s cannot be uploaded: %s", photo.id, error)

    def _sync_photo(self, photo: Photo) -> None:
        wanted, there = self._wanted(photo), self._online_photos.get(photo.id)
        if wanted == there:
            return
        if wanted is None:
            self.cloud.delete_photo(photo.id)
            del self._online_photos[photo.id]
            return
        if there is None or there["filter"] != wanted["filter"]:
            jpeg = self.store.image(photo.id)
            if jpeg is None:
                return  # its compressed copy is not ready
            for name, content in zip(file_names(photo.id), (jpeg, thumbnail(jpeg)), strict=True):
                self.cloud.upload(name, content)
        if photo.event_id and photo.event_id not in self._names:
            name = events.get(self.store.db, photo.event_id)["title"]
            self.cloud.save_event(photo.event_id, name)
            self._names[photo.event_id] = name
        self.cloud.save_photo(wanted)
        self._online_photos[photo.id] = wanted

    # --- what should be online ---

    def _linked(self) -> Linked:
        """Read once for many photos: each guest has a link, so reading them for every photo gets slow."""
        links = self._working_links()
        return Linked(
            events={link["event_id"] for link in links if link["event_id"]},
            by_staff={link["photo_id"] for link in links if not link.get("open_hours")},
            by_guests={link["photo_id"] for link in links if link.get("open_hours")},
        )

    def _wanted(self, photo: Photo, linked: Linked | None = None) -> dict | None:
        linked = linked or self._linked()
        in_gallery = self._belongs_in_gallery(photo)
        event_is_shared = photo.event_id in linked.events
        taken_out = photo.cloud == "leave-out"  # also ends a guest's link, but not one that staff made
        has_link = photo.id in linked.by_staff or (photo.id in linked.by_guests and not taken_out)
        by_hand = photo.cloud == "upload"
        if not (has_link or by_hand or (in_gallery and event_is_shared)):
            return None
        return self._comparable({**vars(photo), "in_gallery": in_gallery, "by_hand": by_hand})

    @staticmethod
    def _belongs_in_gallery(photo: Photo) -> bool:
        if photo.event_id is None or photo.cloud == "leave-out":
            return False
        return photo.cloud == "upload" or Sharing._is_finished(photo)

    @staticmethod
    def _is_finished(photo: Photo) -> bool:
        return photo.kind == "collage" or (photo.kind == "guest" and photo.filter is not None)

    @staticmethod
    def _comparable(row: dict) -> dict:
        keys = ("id", "event_id", "kind", "filter", "width", "height", "in_gallery", "by_hand")
        created_at = datetime.fromisoformat(row["created_at"]).astimezone(UTC).isoformat()
        return {**{key: row[key] for key in keys}, "created_at": created_at}

    def _photo_states(self) -> dict[str, str]:
        states = {}
        linked = self._linked()
        for photo in self.store.recent():
            wanted, there = self._wanted(photo, linked), self._online_photos.get(photo.id)
            if wanted:
                states[photo.id] = "uploaded" if wanted == there else "waiting"
            elif there:
                states[photo.id] = "removing"
        return states

    # --- links ---

    def _working_links(self) -> list[dict]:
        now = datetime.now(UTC)
        return [link for link in self._links if datetime.fromisoformat(link["expires_at"]) > now]

    def _add_link(
        self,
        days: int,
        *,
        one_time: bool,
        event_id: str | None = None,
        photo_id: str | None = None,
        open_hours: int | None = None,
    ) -> str:
        token = secrets.token_urlsafe(32)
        link = {
            "id": str(uuid.uuid4()),
            "token_hash": hashlib.sha256(token.encode()).hexdigest(),
            "event_id": event_id,
            "photo_id": photo_id,
            "one_time": one_time,
            "open_hours": open_hours,
            "expires_at": (datetime.now(UTC) + timedelta(days=days)).isoformat(),
        }
        self._links.append(self._try(lambda cloud: cloud.add_link(link)))
        return f"{self.gallery_url}/{'p' if photo_id else 'g'}/{token}"

    def _delete_links(self, ids: list[str]) -> None:
        self._try(lambda cloud: cloud.delete_links(ids))
        self._links = [link for link in self._links if link["id"] not in ids]

    def _try(self, action):
        if not self.cloud:
            raise SharingError("Sharing is not set up. See the README.")
        try:
            return action(self.cloud)
        except CloudError as error:
            self._failed(error)
            raise SharingError("The booth cannot reach the internet. Try again.") from error

    def _failed(self, error: CloudError) -> None:
        if str(error) != self._last_failure:
            log.warning("sharing stopped for now: %s", error)
        self._last_failure = str(error)
        self.online = False
        self.error = "The online gallery refused the booth. Check GALLERY_URL and BOOTH_KEY." if error.refused else None

    # --- the last known state, for a start without internet ---

    def _load(self) -> None:
        try:
            saved = json.loads(self._file.read_text())
            self._links, self._online_photos = saved["links"], saved["photos"]
        except FileNotFoundError:
            pass
        except (OSError, ValueError, KeyError, TypeError) as error:
            log.warning("the last known sharing state cannot be read: %s", error)

    def _save(self) -> None:
        with self._lock:
            state = json.dumps({"links": self._links, "photos": self._online_photos}).encode()
        if not self._file.exists() or self._file.read_bytes() != state:
            write_durably(self._file, state)
