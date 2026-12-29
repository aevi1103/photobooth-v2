#!/bin/bash
# Checks the Docker setup with the simulated camera: a photo taken through port 3000 survives a restart.
# Uses its own project name and a temporary data folder, so real photos are never touched.
set -euo pipefail
cd "$(dirname "$0")/.."
export STAFF_PIN=2468 BOOTH_DATA_DIR
BOOTH_DATA_DIR=$(mktemp -d)
compose() { docker compose -p photobooth-smoke -f compose.yaml "$@"; }
finish() {
  code=$?
  [ $code = 0 ] || compose logs --tail 40 || true
  compose down --rmi local --timeout 10 >/dev/null 2>&1 || true
  rm -rf "$BOOTH_DATA_DIR"
  [ $code = 0 ] && echo "SMOKE OK" || echo "SMOKE FAILED"
}
trap finish EXIT
fail() { echo "FAIL: $*"; exit 1; }

url=http://127.0.0.1:3000
id=$(uuidgen | tr '[:upper:]' '[:lower:]')
photo_sha() { curl -fsS "$url/api/photos/$id/original" | shasum -a 256 | cut -d' ' -f1; }

compose up --build --wait --wait-timeout 120 --quiet-build
curl -fsS "$url/api/health" | grep -q '"ready":true' || fail "the booth is not ready"
curl -fsS -X POST "$url/api/capture" -H "Origin: $url" -H 'Content-Type: application/json' -d "{\"id\":\"$id\"}" >/dev/null
before=$(photo_sha)

compose restart
compose up --wait --wait-timeout 60
[ "$(photo_sha)" = "$before" ] || fail "the photo changed or disappeared after a restart"
file=$(find "$BOOTH_DATA_DIR" -name '*.jpg' -print -quit)
[ -n "$file" ] || fail "no photo in the data folder"

[ -z "$(docker port "$(compose ps -q camera)")" ] || fail "the camera service is published"
for service in web camera; do
  [ "$(compose exec -T $service id -u)" != 0 ] || fail "$service runs as root"
done
[ "$(docker port "$(compose ps -q web)")" = "3000/tcp -> 127.0.0.1:3000" ] || fail "the web app is open to other computers"
