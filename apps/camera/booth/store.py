"""Originals on disk, <root>/photos/<id>/original.jpg; their records and compressed copies in the database.

A filtered photo is on disk (filtered.jpg) only until its compressed copy is in the database.
"""

import io
import json
import logging
import os
import shutil
import threading
import uuid
from collections import Counter
from dataclasses import astuple, dataclass, replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal

import psycopg
from PIL import Image

from .compress import CompressError, compress_jpeg
from .db import Database
from .settings import Orientation

log = logging.getLogger(__name__)

# In the order of the Photo fields.
UPSERT = """
INSERT INTO photos (id, created_at, state, kind, width, height, filter, event_id, cloud, orientation)
    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
ON CONFLICT (id) DO UPDATE SET
    state = excluded.state, width = excluded.width, height = excluded.height, filter = excluded.filter,
    event_id = excluded.event_id, cloud = excluded.cloud
"""


@dataclass
class Photo:
    id: str
    created_at: str
    state: Literal["pending", "saved", "lost"]
    kind: Literal["guest", "staff", "recovered", "collage"]
    width: int = 0
    height: int = 0
    filter: str | None = None
    event_id: str | None = None
    cloud: Literal["upload", "leave-out"] | None = None  # what staff chose by hand, see sharing.py
    orientation: Orientation = "landscape"  # set at the press, so a new setting never changes older photos


def write_durably(path: Path, data: bytes) -> None:
    """The file is either complete or absent, even if power is cut."""
    temporary = path.with_name(path.name + ".tmp")
    with open(temporary, "wb") as file:
        file.write(data)
        file.flush()
        os.fsync(file.fileno())
    os.replace(temporary, path)
    sync_folder(path.parent)


def sync_folder(folder: Path) -> None:
    descriptor = os.open(folder, os.O_RDONLY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def jpeg_size(data: bytes) -> tuple[int, int]:
    """Decode every pixel, so a truncated file is refused."""
    try:
        with Image.open(io.BytesIO(data), formats=["JPEG"]) as image:
            image.load()
            return image.size
    except (OSError, SyntaxError, Image.DecompressionBombError) as error:
        raise ValueError("not a complete JPEG") from error


def upright(image: Image.Image, orientation: Orientation) -> Image.Image:
    match orientation:
        case "portrait":
            width = round(image.height * 2 / 3)
            left = (image.width - width) // 2
            return image.crop((left, 0, left + width, image.height))
        case "portrait-left":
            return image.transpose(Image.Transpose.ROTATE_90)  # counterclockwise
        case "portrait-right":
            return image.transpose(Image.Transpose.ROTATE_270)
    return image


def upright_size(width: int, height: int, orientation: Orientation) -> tuple[int, int]:
    if orientation == "landscape":
        return width, height
    return (round(height * 2 / 3), height) if orientation == "portrait" else (height, width)


def is_photo_id(id: str) -> bool:
    try:
        return str(uuid.UUID(id)) == id
    except ValueError:
        return False


class PhotoStore:
    def __init__(self, root: Path, db: Database, min_free_bytes: int = 2_000_000_000):
        self.root = Path(root)
        self.db = db
        self.min_free_bytes = min_free_bytes
        self.database_ok = True
        self.event_id: str | None = None  # new photos belong to this event
        self.orientation: Orientation = "landscape"  # of new photos
        self._folder = self.root / "photos"
        self._folder.mkdir(parents=True, exist_ok=True)
        self._photos: dict[str, Photo] = {}
        self._unsaved: set[str] = set()  # records that the database does not have yet
        self._changing = threading.Lock()  # held while a record is read and replaced
        self._syncing = threading.Lock()
        self._uncompressed: set[str] = set()  # photos whose newest version is not in the database yet
        self._filtered_file = threading.Lock()  # held while filtered.jpg is replaced or removed
        self._load()

    def _load(self) -> None:
        known = [
            Photo(**{**row, "created_at": row["created_at"].isoformat()})
            for row in self.db.run(
                "SELECT id::text, created_at, state, kind, width, height, filter, event_id::text, cloud,"
                " orientation FROM photos"
            )
        ]
        ids = {photo.id for photo in known}
        for photo in known + [found for folder in self._folder.iterdir() if (found := self._from_disk(folder, ids))]:
            original = self.original_path(photo.id)
            if photo.state == "saved" and not original.exists():
                log.warning("photo %s is in the database, but its file is gone", photo.id)
                continue
            self._photos[photo.id] = photo
            try:
                if photo.state == "pending" and original.exists():
                    # Power was cut after the photo was written but before its record was.
                    self.save_original(photo.id, original.read_bytes())
                elif photo.id not in ids:
                    self._record(photo)
            except (OSError, ValueError) as error:
                log.warning("skipping unreadable photo %s: %s", photo.id, error)
        have_image = {str(row["photo_id"]) for row in self.db.run("SELECT photo_id FROM images")}
        for photo in self._saved():
            if photo.id not in have_image or self.filtered_path(photo.id).exists():
                self._uncompressed.add(photo.id)

    def _from_disk(self, folder: Path, known: set[str]) -> Photo | None:
        """A photo the database never got: taken during an outage, or before there was a database (photo.json)."""
        if folder.name in known or not is_photo_id(folder.name):
            return None
        try:
            photo = Photo(**json.loads((folder / "photo.json").read_text()))
            if photo.id == folder.name:
                return photo
        except (OSError, ValueError, TypeError):
            pass
        original = folder / "original.jpg"
        if not original.exists():
            return None
        created = datetime.fromtimestamp(original.stat().st_mtime, UTC).isoformat()
        return Photo(folder.name, created, "pending", "recovered")

    def _path(self, id: str, name: str) -> Path:
        if not is_photo_id(id):
            raise ValueError("id must be a lowercase UUID")
        return self._folder / id / name

    def _record(self, photo: Photo) -> Photo:
        """Never fails: during a database outage the record waits here, and the photo itself is safe on disk."""
        self._photos[photo.id] = photo
        self._send(photo.id)
        return photo

    def _update(self, id: str, **changes) -> Photo:
        """Changes only these fields: staff may change others while a guest's photo is being written."""
        with self._changing:
            photo = self._photos[id] = replace(self._photos[id], **changes)
        self._send(id)
        return photo

    def _send(self, id: str) -> None:
        waiting = bool(self._unsaved)
        self._unsaved.add(id)
        if not waiting:  # otherwise the next sync() tries, so a guest does not wait for a broken database
            self.sync()

    def sync(self) -> None:
        """Send waiting records to the database, and notice whether it answers."""
        with self._syncing:
            try:
                if not self._unsaved:
                    self.db.run("SELECT 1")
                for id in list(self._unsaved):
                    self._unsaved.discard(id)  # first, so a change made meanwhile is sent again
                    try:
                        self.db.run(UPSERT, astuple(self._photos[id]))
                    except psycopg.OperationalError:
                        self._unsaved.add(id)
                        raise
                    except psycopg.Error as error:
                        log.error("the database refused the record of photo %s: %s", id, error)
                self.database_ok = True
            except psycopg.OperationalError as error:
                if self.database_ok:
                    log.warning("the database is not answering: %s", error)
                self.database_ok = False

    def begin(self, id: str, kind: str) -> Photo:
        self._path(id, "").mkdir(exist_ok=True)
        sync_folder(self._folder)
        created = datetime.now(UTC).isoformat()
        return self._record(Photo(id, created, "pending", kind, event_id=self.event_id, orientation=self.orientation))

    def save_original(self, id: str, data: bytes) -> Photo:
        width, height = upright_size(*jpeg_size(data), self._photos[id].orientation)
        write_durably(self.original_path(id), data)
        photo = self._update(id, state="saved", width=width, height=height)
        self._uncompressed.add(id)
        return photo

    def save_filtered(self, id: str, data: bytes, filter: str) -> Photo:
        if self._photos[id].state != "saved":
            raise KeyError(id)
        jpeg_size(data)
        with self._filtered_file:
            write_durably(self.filtered_path(id), data)
        photo = self._update(id, filter=filter)
        self._uncompressed.add(id)
        return photo

    def save_collage(self, id: str, data: bytes, filter: str) -> Photo:
        """Photos that the web app put on one print. Kept like a photo; sending it again changes nothing."""
        known = self.get(id)
        if known and known.kind != "collage":
            raise KeyError(id)
        width, height = jpeg_size(data)
        self._path(id, "").mkdir(exist_ok=True)
        sync_folder(self._folder)
        write_durably(self.original_path(id), data)
        if known:
            photo = self._update(id, width=width, height=height, filter=filter)
        else:
            created = datetime.now(UTC).isoformat()
            photo = self._record(Photo(id, created, "saved", "collage", width, height, filter, self.event_id))
        self._uncompressed.add(id)
        return photo

    def compress_waiting(self) -> None:
        """Put compressed copies into the database. Slow, so it runs in the background."""
        for id in list(self._uncompressed):
            if id in self._unsaved:
                continue  # its record goes first
            self._uncompressed.discard(id)  # first, so a filter chosen meanwhile is compressed again
            try:
                self._compress(id)
            except psycopg.OperationalError:
                self._uncompressed.add(id)
                return
            except (OSError, CompressError, psycopg.Error) as error:
                log.error("photo %s stays on disk only, compressing it failed: %s", id, error)

    def _compress(self, id: str) -> None:
        filtered = self.filtered_path(id)
        with self._filtered_file:
            version = filtered.stat().st_ino if filtered.exists() else None
            data = filtered.read_bytes() if version else self.original(id)
        self.db.run(
            "INSERT INTO images (photo_id, jpeg) VALUES (%s, %s) ON CONFLICT (photo_id) DO UPDATE SET jpeg = excluded.jpeg",
            (id, compress_jpeg(data)),
        )
        with self._filtered_file:
            if version and filtered.exists() and filtered.stat().st_ino == version:
                filtered.unlink()

    def original(self, id: str) -> bytes:
        """As guests see it, without the filter. The file on disk stays as the camera made it."""
        photo = self._photos[id]
        if photo.orientation == "landscape":
            return self.original_path(id).read_bytes()
        out = io.BytesIO()
        with Image.open(self.original_path(id)) as image:
            # Without the EXIF data: a camera on its side may write there how to turn the picture.
            upright(image, photo.orientation).save(out, "JPEG", quality=95, icc_profile=image.info.get("icc_profile"))
        return out.getvalue()

    def image(self, id: str) -> bytes | None:
        """The photo as the guest left it: the waiting file, or else the copy in the database."""
        try:
            return self.filtered_path(id).read_bytes()
        except FileNotFoundError:
            rows = self.db.run("SELECT jpeg FROM images WHERE photo_id = %s", (id,))
            return bytes(rows[0]["jpeg"]) if rows else None

    def mark_lost(self, id: str) -> None:
        self._update(id, state="lost")

    def get(self, id: str) -> Photo | None:
        return self._photos.get(id)

    def _saved(self) -> list[Photo]:
        return [photo for photo in list(self._photos.values()) if photo.state == "saved"]

    def recent(self, limit: int | None = None) -> list[Photo]:
        return sorted(self._saved(), key=lambda photo: photo.created_at, reverse=True)[:limit]

    def change(self, ids: list[str], **changes) -> None:
        """KeyError if there is no such photo; then none is changed."""
        for photo in [self._photos[id] for id in ids]:
            self._update(photo.id, **changes)

    def photos_per_event(self) -> Counter[str | None]:
        return Counter(photo.event_id for photo in self._saved())

    def forget_event(self, event_id: str) -> None:
        """Records of photos that were never saved do not show in the gallery, so staff cannot move them."""
        self.change([photo.id for photo in list(self._photos.values()) if photo.event_id == event_id], event_id=None)

    def original_path(self, id: str) -> Path:
        return self._path(id, "original.jpg")

    def filtered_path(self, id: str) -> Path:
        return self._path(id, "filtered.jpg")

    def count(self) -> int:
        return len(self._saved())

    def free_bytes(self) -> int:
        return shutil.disk_usage(self.root).free

    def has_space(self) -> bool:
        return self.free_bytes() >= self.min_free_bytes
