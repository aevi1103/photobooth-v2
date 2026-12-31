import io
import os

import pytest
from PIL import Image

from booth.db import Database
from booth.store import PhotoStore


@pytest.fixture(scope="session")
def jpeg() -> bytes:
    out = io.BytesIO()
    Image.effect_noise((6240, 4160), 40).convert("RGB").save(out, "JPEG", quality=60)
    return out.getvalue()


@pytest.fixture(scope="session")
def database():
    # Started by scripts/with-test-db.sh.
    database = Database(os.environ.get("TEST_DATABASE_URL", "postgresql://booth@127.0.0.1:5434/booth_test"))
    database.prepare(wait_seconds=0)
    yield database
    database.close()


@pytest.fixture
def db(database) -> Database:
    database.run("TRUNCATE photos, images, settings, event_images, events, staff_pin, audit_log")
    return database


@pytest.fixture
def store(tmp_path, db) -> PhotoStore:
    return PhotoStore(tmp_path, db, min_free_bytes=0)
