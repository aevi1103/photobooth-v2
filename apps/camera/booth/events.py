"""The events that staff prepare. The current one is also in the settings, where guests see it."""

import uuid
from datetime import date as Date
from typing import Annotated

from pydantic import BaseModel, StringConstraints

from .db import Database
from .settings import ImageId

COLUMNS = "id::text, title, date::text, details, image::text"


class NoSuchEvent(Exception):
    pass


class EventDetails(BaseModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    date: Date
    details: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = ""
    image: ImageId | None = None


def load(db: Database) -> list[dict]:
    return db.run(f"SELECT {COLUMNS} FROM events ORDER BY date DESC, created_at DESC")


def get(db: Database, id: str) -> dict:
    return _one(db.run(f"SELECT {COLUMNS} FROM events WHERE id = %s", (id,)))


def add(db: Database, event: EventDetails) -> str:
    id = str(uuid.uuid4())
    db.run(
        "INSERT INTO events (id, title, date, details, image) VALUES (%s, %s, %s, %s, %s) ON CONFLICT DO NOTHING",
        (id, event.title, event.date, event.details, event.image),
    )
    return id


def change(db: Database, id: str, event: EventDetails) -> None:
    _one(
        db.run(
            "UPDATE events SET title = %s, date = %s, details = %s, image = %s WHERE id = %s RETURNING id",
            (event.title, event.date, event.details, event.image, id),
        )
    )


def delete(db: Database, id: str) -> None:
    _one(db.run("DELETE FROM events WHERE id = %s RETURNING id", (id,)))


def _one(rows: list[dict]) -> dict:
    if not rows:
        raise NoSuchEvent
    return rows[0]
