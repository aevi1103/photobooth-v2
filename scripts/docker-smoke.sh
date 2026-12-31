#!/bin/bash
# Checks the Docker setup with the simulated camera: a photo taken through port 3000 survives a restart.
# Uses its own project name, database and temporary data folder, so real photos are never touched.
set -euo pipefail
cd "$(dirname "$0")/.."
export STAFF_PIN=2468 POSTGRES_PASSWORD=smoke BOOTH_DATA_DIR
BOOTH_DATA_DIR=$(mktemp -d)
compose() { docker compose -p photobooth-smoke -f compose.yaml "$@"; }
finish() {
  code=$?
  [ $code = 0 ] || compose logs --tail 40 || true
  compose down --rmi local --volumes --timeout 10 >/dev/null 2>&1 || true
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
staff() { curl -sS -o /dev/null -w '%{http_code}' -X "$1" "$url/api/staff/$2" -H "Origin: $url" -d "$3"; }
[ "$(staff POST login '{"pin":"2468"}')" = 200 ] || fail "the PIN from .env does not ask for a new one"
[ "$(staff PUT pin '{"current":"2468","pin":"9753"}')" = 204 ] || fail "the PIN cannot be changed"

compose restart
compose up --wait --wait-timeout 60
[ "$(photo_sha)" = "$before" ] || fail "the photo changed or disappeared after a restart"
[ "$(staff POST login '{"pin":"9753"}')" = 204 ] || fail "the new PIN is lost after a restart"
[ "$(staff POST login '{"pin":"2468"}')" = 401 ] || fail "the PIN from .env still works"
file=$(find "$BOOTH_DATA_DIR" -name '*.jpg' -print -quit)
[ -n "$file" ] || fail "no photo in the data folder"

[ -z "$(docker port "$(compose ps -q camera)")" ] || fail "the camera service is published"
records() { compose exec -T db psql -U booth -tAc "SELECT count(*) FROM photos WHERE state = 'saved'"; }
images() { compose exec -T db psql -U booth -tAc "SELECT count(*) FROM images WHERE length(jpeg) > 10000"; }
[ "$(records)" = 1 ] || fail "the photo is not in the database"
for _ in $(seq 10); do [ "$(images)" = 1 ] && break; sleep 1; done
[ "$(images)" = 1 ] || fail "the compressed photo is not in the database"
[ -z "$(docker port "$(compose ps -q db)")" ] || fail "the database is published"

compose stop db
second=$(uuidgen | tr '[:upper:]' '[:lower:]')
curl -fsS -X POST "$url/api/capture" -H "Origin: $url" -H 'Content-Type: application/json' -d "{\"id\":\"$second\"}" >/dev/null \
  || fail "no photo while the database is down"
compose start --wait db
for _ in $(seq 20); do [ "$(records)" = 2 ] && break; sleep 1; done
[ "$(records)" = 2 ] || fail "the photo taken during the outage did not reach the database"

for service in web camera; do
  [ "$(compose exec -T $service id -u)" != 0 ] || fail "$service runs as root"
done
[ "$(docker port "$(compose ps -q web)")" = "3000/tcp -> 127.0.0.1:3000" ] || fail "the web app is open to other computers"
