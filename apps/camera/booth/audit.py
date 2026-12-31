"""Who opened the staff screen and what staff changed, for good. Everybody uses the same PIN, so it names no person."""

import logging
import re
import uuid

import psycopg

from .db import Database

log = logging.getLogger(__name__)

SHOWN = 200
SIGN_INS = {
    "signed-in": "Signed in",
    "default-pin": "Entered the PIN from .env, which must be changed first",
    "wrong-pin": "Wrong PIN",
    "locked": "Wrong PIN, sign-in locked for a minute",
}
PICTURE = re.compile("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")


class AuditLog:
    def __init__(self, db: Database):
        self._db = db

    def record(self, action: str, details: list[str] | None = None) -> None:
        """A database that is down must not stop staff: the entry is then only in the service log."""
        try:
            self._db.run(
                "INSERT INTO audit_log (id, action, details) VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
                (str(uuid.uuid4()), action, details or []),
            )
        except psycopg.Error as error:
            log.error("not in the audit log: %s %s: %s", action, details or "", error)

    def newest(self) -> list[dict]:
        rows = self._db.run("SELECT id::text, at, action, details FROM audit_log ORDER BY at DESC LIMIT %s", (SHOWN,))
        return [{**row, "at": row["at"].isoformat()} for row in rows]


def changes(old: dict, new: dict, name: str = "") -> list[str]:
    """One line for each value that differs, such as "exposure iso: 200 → 400"."""
    found = []
    for key in [*old, *(key for key in new if key not in old)]:
        before, after = old.get(key), new.get(key)
        label = f"{name} {key}".strip().replace("_", " ")
        if before == after:
            continue
        if isinstance(before, dict) and isinstance(after, dict):
            found += changes(before, after, label)
        else:
            found.append(f"{label}: {_text(before)} → {_text(after)}")
    return found


def settings_changes(old: dict, new: dict) -> list[str]:
    """Filters are compared by id, and shown with their name."""

    def by_id(settings: dict) -> tuple[dict, dict]:
        return {**settings, "filters": {}}, {filter["id"]: filter for filter in settings["filters"]}

    (old, old_filters), (new, new_filters) = by_id(old), by_id(new)
    found = changes(old, new)
    for id in [*old_filters, *(id for id in new_filters if id not in old_filters)]:
        before, after = old_filters.get(id), new_filters.get(id)
        if before and after:
            found += changes(before, after, f'filter "{after["name"]}"')
        else:
            found.append(f'filter "{(after or before)["name"]}" {"added" if after else "deleted"}')
    return found


def _text(value) -> str:
    if value is None or value == "" or value == []:
        return "none"
    if isinstance(value, bool):
        return "on" if value else "off"
    if isinstance(value, dict):
        return "set"
    if isinstance(value, list):
        return ", ".join(map(str, value))
    return "a picture" if PICTURE.fullmatch(str(value)) else str(value)
