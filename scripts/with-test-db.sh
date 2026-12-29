#!/bin/bash
# Usage: scripts/with-test-db.sh <command...>
# Runs the command while a throwaway test database is up on port 5434.
file="$(dirname "$0")/../compose.test.yaml"
trap 'docker compose -f "$file" down --volumes --timeout 1 >/dev/null 2>&1' EXIT
docker compose -f "$file" up --detach --wait --quiet-pull 2>/dev/null || { echo "The test database did not start. Is Docker running?"; exit 1; }
"$@"
