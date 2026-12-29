"""Photo files on disk: <root>/photos/<id>/{photo.json,original.jpg,filtered.jpg}."""

import io
import json
import logging
import os
import shutil
import uuid
from dataclasses import asdict, dataclass, replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal

from PIL import Image

log = logging.getLogger(__name__)


@dataclass
class Photo:
    id: str
    created_at: str
    state: Literal["pending", "saved", "lost"]
    kind: Literal["guest", "staff", "recovered"]
    width: int = 0
    height: int = 0
    filter: str | None = None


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


class PhotoStore:
    def __init__(self, root: Path, min_free_bytes: int = 2_000_000_000):
        self.root = Path(root)
        self.min_free_bytes = min_free_bytes
        self._folder = self.root / "photos"
        self._folder.mkdir(parents=True, exist_ok=True)
        self._photos: dict[str, Photo] = {}
        for record in self._folder.glob("*/photo.json"):
            self._load(record)

    def _load(self, record: Path) -> None:
        try:
            photo = Photo(**json.loads(record.read_text()))
            self._photos[photo.id] = photo
            original = self.original_path(photo.id)
            if photo.state == "pending" and original.exists():
                # Power was cut after the photo was written but before its record was.
                self.save_original(photo.id, original.read_bytes())
        except (OSError, ValueError, TypeError) as error:
            log.warning("skipping unreadable photo record %s: %s", record, error)

    def _path(self, id: str, name: str) -> Path:
        if str(uuid.UUID(id)) != id:
            raise ValueError("id must be a lowercase UUID")
        return self._folder / id / name

    def _record(self, photo: Photo) -> Photo:
        write_durably(self._path(photo.id, "photo.json"), json.dumps(asdict(photo)).encode())
        self._photos[photo.id] = photo
        return photo

    def begin(self, id: str, kind: str) -> Photo:
        self._path(id, "").mkdir(exist_ok=True)
        sync_folder(self._folder)
        return self._record(Photo(id, datetime.now(UTC).isoformat(), "pending", kind))

    def save_original(self, id: str, data: bytes) -> Photo:
        width, height = jpeg_size(data)
        write_durably(self.original_path(id), data)
        return self._record(replace(self._photos[id], state="saved", width=width, height=height))

    def save_filtered(self, id: str, data: bytes, filter: str) -> Photo:
        photo = self._photos[id]
        if photo.state != "saved":
            raise KeyError(id)
        jpeg_size(data)
        write_durably(self.filtered_path(id), data)
        return self._record(replace(photo, filter=filter))

    def mark_lost(self, id: str) -> None:
        self._record(replace(self._photos[id], state="lost"))

    def get(self, id: str) -> Photo | None:
        return self._photos.get(id)

    def _saved(self) -> list[Photo]:
        return [photo for photo in list(self._photos.values()) if photo.state == "saved"]

    def recent(self, limit: int) -> list[Photo]:
        return sorted(self._saved(), key=lambda photo: photo.created_at, reverse=True)[:limit]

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
