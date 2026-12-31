#!/bin/bash
# Usage: scripts/install-filters.sh
# Adds the custom filters in filters.json to the running booth, with which filters are on and the default one.
# Goes through the camera service, which checks them and uses them without a restart. Safe to repeat: filters with the
# same id are replaced, and other filters and settings stay.
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose exec -T camera python - "$(cat scripts/filters.json)" <<'PYTHON'
import json
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen

URL = "http://127.0.0.1:8000/settings"
new = json.loads(sys.argv[1])


def call(request):
    try:
        return json.load(urlopen(request, timeout=30))
    except HTTPError as error:
        sys.exit(f"The filters were not installed: {error.read().decode()}")


settings = call(URL)["settings"]
ids = {filter["id"] for filter in new["filters"]}
others = [filter for filter in settings["filters"] if filter["id"] not in ids]
if len(others) + len(ids) > 20:
    sys.exit(f"The booth can have 20 custom filters. Delete {len(others) + len(ids) - 20} of its other filters first.")
other_ids = {filter["id"] for filter in others}
settings["filters"] = new["filters"] + others
settings["hidden"] = new["hidden"] + [id for id in settings["hidden"] if id in other_ids]
settings["default_filter"] = new["default_filter"]

body = json.dumps(settings).encode()
saved = call(Request(URL, body, {"Content-Type": "application/json"}, method="PUT"))
assert saved["filters"] == settings["filters"], "the booth did not keep every filter setting: update its camera service, then run this again"
print(f"Installed {len(ids)} filters. The booth now has {len(saved['filters'])}.")
PYTHON
