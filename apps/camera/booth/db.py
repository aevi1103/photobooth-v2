"""The PostgreSQL database: photo records, a compressed copy of each photo, settings and the event image. Originals stay on disk."""

import logging
import os
import threading
import time

import psycopg
from psycopg.rows import dict_row

log = logging.getLogger(__name__)

# shortcut: created if missing, and every change must be safe to repeat. Add a migration tool once one is not.
TABLES = """
CREATE TABLE IF NOT EXISTS events (
    id uuid PRIMARY KEY,
    title text NOT NULL,
    date date NOT NULL,
    details text NOT NULL,
    image uuid, -- in event_images
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS photos (
    id uuid PRIMARY KEY,
    created_at timestamptz NOT NULL,
    state text NOT NULL CHECK (state IN ('pending', 'saved', 'lost')),
    kind text NOT NULL,
    width integer NOT NULL,
    height integer NOT NULL,
    filter text
);
CREATE TABLE IF NOT EXISTS images (
    photo_id uuid PRIMARY KEY REFERENCES photos (id) ON DELETE CASCADE,
    jpeg bytea NOT NULL -- compressed; with the filter, once the guest has chosen one
);
CREATE TABLE IF NOT EXISTS settings (
    id boolean PRIMARY KEY DEFAULT true CHECK (id), -- one row only
    value jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS staff_pin (
    id boolean PRIMARY KEY DEFAULT true CHECK (id), -- one row only, none until staff choose a PIN
    hash bytea NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_log (
    id uuid PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT now(),
    action text NOT NULL,
    details text[] NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_log_at ON audit_log (at);
CREATE TABLE IF NOT EXISTS event_images (
    id uuid PRIMARY KEY,
    webp bytea NOT NULL
);
ALTER TABLE photos ADD COLUMN IF NOT EXISTS event_id uuid REFERENCES events (id);
ALTER TABLE photos ADD COLUMN IF NOT EXISTS cloud text CHECK (cloud IN ('upload', 'leave-out'));
ALTER TABLE photos ADD COLUMN IF NOT EXISTS orientation text NOT NULL DEFAULT 'landscape';
-- Set again at every start, because older databases have it without 'collage'.
ALTER TABLE photos DROP CONSTRAINT IF EXISTS photos_kind_check;
ALTER TABLE photos ADD CONSTRAINT photos_kind_check CHECK (kind IN ('guest', 'staff', 'recovered', 'collage'));
"""


class Database:
    def __init__(self, url: str):
        self.url = url
        self._lock = threading.Lock()
        self._connection: psycopg.Connection | None = None

    def prepare(self, wait_seconds: float) -> None:
        """Create the tables, waiting for a database that is still starting."""
        end = time.monotonic() + wait_seconds
        while True:
            try:
                self.run(TABLES)
                return
            except psycopg.OperationalError as error:
                if time.monotonic() >= end:
                    raise SystemExit(f"The database is not answering: {error}") from error
                log.warning("waiting for the database: %s", error)
            time.sleep(1)

    def run(self, query: str, params: tuple | None = None) -> list[dict]:
        """One statement, committed at once. A cut connection is opened again, so every statement must be repeatable."""
        with self._lock:
            for attempt in (1, 2):
                try:
                    if self._connection is None:
                        self._connection = self._connect()
                    cursor = self._connection.execute(query, params)
                    return cursor.fetchall() if cursor.description else []
                except (psycopg.OperationalError, psycopg.InterfaceError):
                    self._close()
                    if attempt == 2:
                        raise

    def close(self) -> None:
        with self._lock:
            self._close()

    def _close(self) -> None:
        if self._connection:
            self._connection.close()
        self._connection = None

    def _connect(self) -> psycopg.Connection:
        # Short limits: a guest must not wait for a database that hangs.
        return psycopg.connect(
            self.url,
            password=os.environ.get("POSTGRES_PASSWORD"),
            autocommit=True,
            row_factory=dict_row,
            connect_timeout=2,
            tcp_user_timeout=3000,
            options="-c timezone=UTC -c statement_timeout=5000",
        )
