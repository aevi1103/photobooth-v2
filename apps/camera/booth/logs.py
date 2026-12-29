"""The newest log lines, for the staff screen. They start over when the service restarts."""

import logging
from collections import deque
from datetime import UTC, datetime

KEPT = 200


class RecentLogs(logging.Handler):
    def __init__(self):
        super().__init__()
        self.started_at = datetime.now(UTC).isoformat()
        self._entries: deque[dict] = deque(maxlen=KEPT)

    def emit(self, record: logging.LogRecord) -> None:
        cause = f": {record.exc_info[1]}" if record.exc_info else ""
        self._entries.appendleft(
            {
                "at": datetime.fromtimestamp(record.created, UTC).isoformat(),
                "level": record.levelname.lower(),
                "message": record.getMessage() + cause,
            }
        )

    def newest_first(self) -> list[dict]:
        with self.lock:
            return list(self._entries)
