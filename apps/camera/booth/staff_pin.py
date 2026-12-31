"""The staff PIN, once staff have chosen their own. Only a salted hash is kept, and it never leaves this service."""

import hashlib
import hmac
import os

from .db import Database

SALT_BYTES = 16


def _hash(pin: str, salt: bytes) -> bytes:
    return salt + hashlib.scrypt(pin.encode(), salt=salt, n=2**14, r=8, p=1)


class StaffPin:
    def __init__(self, db: Database):
        self._db = db
        self._saved: bytes | None = None  # kept, so that staff can sign in while the database is not answering

    def check(self, pin: str) -> dict[str, bool]:
        """`set` is false until staff choose a PIN. If the database cannot tell, this fails."""
        if self._saved is None:
            rows = self._db.run("SELECT hash FROM staff_pin")
            self._saved = rows[0]["hash"] if rows else None
        saved = self._saved
        if saved is None:
            return {"set": False, "ok": False}
        return {"set": True, "ok": hmac.compare_digest(_hash(pin, saved[:SALT_BYTES]), saved)}

    def change(self, pin: str) -> None:
        new = _hash(pin, os.urandom(SALT_BYTES))
        self._db.run(
            "INSERT INTO staff_pin (hash) VALUES (%s)"
            " ON CONFLICT (id) DO UPDATE SET hash = excluded.hash, updated_at = now()",
            (new,),
        )
        self._saved = new
