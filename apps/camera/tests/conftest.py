import io

import pytest
from PIL import Image

from booth.store import PhotoStore


@pytest.fixture(scope="session")
def jpeg() -> bytes:
    out = io.BytesIO()
    Image.effect_noise((6240, 4160), 40).convert("RGB").save(out, "JPEG", quality=60)
    return out.getvalue()


@pytest.fixture
def store(tmp_path) -> PhotoStore:
    return PhotoStore(tmp_path, min_free_bytes=0)
