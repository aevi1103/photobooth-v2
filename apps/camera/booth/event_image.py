"""The pictures that staff choose: for an event, and behind a collage. Kept in the database only: staff have the originals."""

import io
import uuid

from PIL import Image, ImageOps

from .db import Database

SCREEN = 1920  # longest side
PRINT = 3600  # a strip is 3600 high


def add(db: Database, data: bytes, longest: int = SCREEN) -> str:
    """Raises ValueError if the data is not a usable picture."""
    out = io.BytesIO()
    try:
        with Image.open(io.BytesIO(data), formats=("JPEG", "PNG", "WEBP")) as image:
            image.thumbnail((longest, longest))
            image = ImageOps.exif_transpose(image)
            image.convert("RGBA" if image.has_transparency_data else "RGB").save(out, "WEBP", quality=85)
    except (OSError, SyntaxError, Image.DecompressionBombError) as error:
        raise ValueError(str(error)) from error
    id = str(uuid.uuid4())
    db.run("INSERT INTO event_images (id, webp) VALUES (%s, %s) ON CONFLICT DO NOTHING", (id, out.getvalue()))
    return id


def get(db: Database, id: str) -> bytes | None:
    rows = db.run("SELECT webp FROM event_images WHERE id = %s", (id,))
    return bytes(rows[0]["webp"]) if rows else None
