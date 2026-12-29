# Photo Booth v2 Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests take a real X-T3 flash photo, pick a filter and finish without help; no photo is lost.

**Architecture:** A Python service owns the camera and the photo files. A Next.js app serves the guest and staff screens, applies filters in the browser with WebGL, and is the only thing the browser talks to. Both run in Docker; on a Mac with the real camera, the Python service runs outside Docker.

**Tech Stack:** pnpm + Turborepo, Next.js App Router + TypeScript, shadcn/ui, Tailwind v4, Vitest, Playwright; Python 3.13, uv, FastAPI, python-gphoto2, Pillow, pytest; Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-28-photobooth-v2-design.md`

## Global Constraints

- Project root: `/Users/aevi/repo/photobooth-v2`. Read from `/Users/aevi/repo/photo-booth`; never change it
- Pin exact versions: gphoto2 2.6.4 (verified: bundles libgphoto2 2.5.34), next 16.5.3, react 19.3.1, turbo 2.11.18, shadcn 4.24.1, tailwindcss 4.3.5, vitest 5.1.2, @playwright/test 1.66.1, fastapi 0.170.1, uvicorn 0.58.0, pillow 13.0.0, httpx 0.29.0, pytest 9.2.0. TypeScript: the version `create-next-app` selects
- Before Next.js code, read the matching page in `apps/web/node_modules/next/dist/docs/`
- The shutter fires only after a guest or staff press. No code path re-fires automatically
- Never save a video frame as a photo
- Original written and flushed to disk before the camera's copy is deleted and before the API answers
- Published ports bind to `127.0.0.1` only. The camera service is never published by Docker
- Do not add `proxy.ts` to the web app: Next.js cuts request bodies at 10MB when it is present
- Screens: landscape, 1920x1080, usable at 1280x800, touch targets at least 64px, no keyboard needed
- Guest text is short and plain. Exact copy: "Touch to start", "Pick a filter", "Retake", "Done", "Thank you!", "Let's try that again", "Try again", "Please get the host"

## Verified on the real X-T3 (2026-12-28, firmware 4.11)

- USB capture and download work; a 6240x3512 JPEG arrived and its EXIF says the flash fired
- Photos sit in the camera's temporary memory (`/store_10000001`, about 32 shots) until downloaded and deleted. **Losing camera power before download loses the photo**, so download at once
- `ptpcamerad` on macOS ignores a normal stop; only `pkill -9 -x ptpcamerad` works, and it comes back
- The camera's clock is wrong (it says January 2026), so use the computer's time

**Camera test results (Task 1):**

| Test | Result |
|---|---|
| 5 shots | 5/5, about 1.2s each including download |
| 50 shots, 5s apart | **49/50**. Shot 22 never fired: camera busy before the shutter, and the script did not wait. Fixed |
| 50 shots, manual flash | **49/50**. Autofocus errors on 36-38; 36 and 37 recovered on the second try. Shot 38 never fired: the script compared against a cached shutter count and withheld the retry. Fixed |
| 50 shots, after both fixes | **50/50**, average 1.1s. Shot 45 hit the same error and recovered in 4.0s |
| Unplug and reconnect | Reconnected by itself in 6.5s, then 2/2. The first shot, before unplugging, did not fire; probably autofocus found no lock |
| Cam Link preview during capture | 5/5; preview stayed at 60 frames/s, longest pause 26 ms, 1920x1080 |
| Photos lost | None: the camera's shutter counter matches the photos received |

**What the service must do because of this:**
- **Connect the camera directly, never through the shared USB hub.** Through the hub (with the Cam Link and a card reader) about 1% of requests failed and captures broke; directly, 0 of 24,911 failed
- **Send the exposure settings on every connection.** While tethered the camera ignores its dials, and after a reconnect it went back to 1/8s and f/2.8. Settable by name: `shutterspeed`, `f-number`, `iso`, `imagesize`. Read back after 3s, because libgphoto2 caches values for about 2s
- **Set property `d359` (exposure preview) to `3`.** At its default `1`, the preview goes nearly black with flash exposure settings (brightness 6 against 57)
- **After a failed capture, release the shutter button:** set `d208` to `4`, then `opcode` to `0x100e,0x0,0x0`. Otherwise every later capture fails, even after reconnecting. A release error is normal when autofocus found no lock
- `GP_ERROR_CAMERA_BUSY` (-110) before firing: wait and ask again. On `exit()` it is harmless
- Decide "fired or not" from `shuttercounter` plus the camera's file list, read after the 2s cache expires. This applies to the "before" reading too: leave at least 2.5s after the previous reading, or a safe retry is refused
- Expect an autofocus error about once in 25 to 50 shots. Retry by itself when nothing fired; the guest waits about 4s instead of 1s
- Keep the `CameraFile` object alive while copying its data; otherwise the bytes are garbage
- **Take the live preview over USB, not HDMI (changed 2026-12-29; the Cam Link is no longer used).** In photo mode the X-T3's HDMI picture has only about 450 lines of detail, whatever the menu settings; movie mode is sharp but refuses USB control. `capture_preview` gives 1024x768 (3:2 inside black bars) at 54-59 frames/s with `liveviewsize` `XGA` and `d173` `3`
- During the USB preview the camera refuses every setting (-1 or -2). Open a new session first, about 0.5s. It gives no preview (-110) while a photo waits on the camera, so download and delete before starting it again
- Ignore the EXIF flash field. It said yes for 2 much darker TTL photos, and no for all 99 manual-flash photos, which were clearly lit. Judge by brightness
- Use manual flash: brightness stayed within 162-173 across 99 photos, against 40-122 in the TTL run. The test power overexposed close objects, so set power and aperture at the venue
- `capturemode` reads "Self-timer" although no delay is active (`capturedelay` is 0), so do not warn on it; check `capturedelay`

## Review Focus

1. Autofocus can't lock on a dark or blank scene: the shutter never fires; the guest gets "Let's try that again", not a frozen screen (Task 3)
2. A guest double-taps Start or Done: one photo, one save (Task 6)
3. The Pi loses power mid-save: on restart, no half-written photo is listed and good ones remain (Task 2)
4. The Cam Link is unplugged mid-event: the preview says it's unavailable, photos still work, and the preview returns when plugged back in (Task 6)
5. Someone presses the camera's own shutter button while tethered: that photo is saved separately and never shown to a guest as theirs (Task 3)

## File Structure

```
package.json, pnpm-workspace.yaml, turbo.json, .gitignore, .dockerignore, .env.example
apps/camera/
  pyproject.toml, package.json, Dockerfile
  booth/camera.py       Camera protocol, errors, SimulatedCamera
  booth/gphoto.py       GPhotoCamera (only file importing gphoto2)
  booth/store.py        PhotoStore: files on disk
  booth/service.py      Booth: lock, capture, recovery, reconnect
  booth/api.py          FastAPI routes
  tests/
apps/web/
  app/page.tsx, app/staff/page.tsx, app/api/**/route.ts
  components/booth/*, components/staff/*, components/ui/* (shadcn)
  lib/filters.ts (copied), lib/render.ts, lib/booth-machine.ts, lib/camera-client.ts, lib/staff-auth.ts, lib/guard.ts
  tests/ (Vitest), e2e/ (Playwright), Dockerfile
scripts/camera_check.py, scripts/mac-camera.sh
compose.yaml, compose.mac-usb.yaml, compose.pi.yaml, README.md, docs/pi-setup.md
```

---

### Task 1: Finish the camera test (needs the user and the X-T3)

**Files:** Create `scripts/camera_check.py`, `scripts/mac-camera.sh`

**Interfaces:** Produces `scripts/mac-camera.sh <command...>`: runs a command while keeping `ptpcamerad` stopped (`pkill -9 -x ptpcamerad` every 0.05s), and stops doing so when the command exits.

- [x] **Step 1:** Ask the user to set 3:2, single drive, 1/125s, ISO 200, about f/5.6, mechanical shutter, and manual flash at low power
- [x] **Step 2:** Write `mac-camera.sh`, and `camera_check.py --shots N --interval S --out DIR` using one open connection. Per shot: capture, download, check the JPEG decodes, delete the camera's copy. Print seconds per shot, size, flash fired, and SHA-256 duplicates; exit 1 on any miss
- [x] **Step 3:** With the user's OK, run `scripts/mac-camera.sh uv run --with gphoto2==2.6.4 --with pillow==13.0.0 scripts/camera_check.py --shots 5 --interval 5 --out /tmp/xt3`. Expected: `5/5 ok, 0 duplicates, flash 5/5`, 6240x4160
- [x] **Step 4:** Same with `--shots 50 --interval 5`. Expected `50/50 ok`. The user confirms the flash really fired throughout
- [x] **Step 5:** User unplugs and reconnects USB; run 1 shot. Expected `1/1 ok`
- [x] **Step 6:** Open the Cam Link in a browser preview and run 5 shots. The user confirms the preview stays live
- [x] **Step 7:** Record the results in this plan and commit. **If steps 3-5 fail, stop and ask the user. If only step 6 fails, test USB preview and ask**

Tasks 2-8 don't need the camera and may go ahead of steps 3-6.

---

### Task 2: Monorepo and photo storage

**Files:** Create the root files, `apps/camera/pyproject.toml`, `apps/camera/package.json`, `booth/store.py`; Test `apps/camera/tests/test_store.py`

**Interfaces:** Produces
```python
@dataclass
class Photo:
    id: str; created_at: str; state: Literal["pending", "saved", "lost"]
    kind: Literal["guest", "staff", "recovered"]
    width: int = 0; height: int = 0; filter: str | None = None

class PhotoStore:
    def __init__(self, root: Path, min_free_bytes: int = 2_000_000_000)
    def begin(self, id: str, kind: str) -> Photo      # writes a pending record
    def save_original(self, id: str, data: bytes) -> Photo   # ValueError if not a full JPEG
    def save_filtered(self, id: str, data: bytes, filter: str) -> Photo
    def mark_lost(self, id: str) -> None
    def get(self, id: str) -> Photo | None
    def recent(self, limit: int) -> list[Photo]       # saved only, newest first
    def original_path(self, id: str) -> Path
    def filtered_path(self, id: str) -> Path
    def count(self) -> int
    def has_space(self) -> bool
```

Layout: `<root>/photos/<id>/{photo.json,original.jpg,filtered.jpg}`. Ids must be UUIDs, otherwise `ValueError`. Every write goes to a temporary file, then fsync, `os.replace`, and fsync of the folder.

- [ ] **Step 1:** Root workspace: `pnpm dev|build|test|lint` run through Turbo. `apps/camera/package.json` maps `test` to `uv run pytest` and `dev` to `uv run uvicorn booth.api:app --host 127.0.0.1 --port 8000`. Ignore `data/`, `.env`, build output
- [ ] **Step 2:** Write failing tests
```python
def test_original_is_byte_identical(store, jpeg):
    store.begin(ID, "guest"); photo = store.save_original(ID, jpeg)
    assert store.original_path(ID).read_bytes() == jpeg
    assert (photo.state, photo.width, photo.height) == ("saved", 6240, 4160)

def test_rejects_truncated_jpeg(store, jpeg):
    store.begin(ID, "guest")
    with pytest.raises(ValueError): store.save_original(ID, jpeg[: len(jpeg) // 2])
    assert store.get(ID).state == "pending"

def test_power_loss_leftovers_are_not_listed(store, jpeg):
    store.begin(ID, "guest")
    (store.original_path(ID).parent / "original.jpg.tmp").write_bytes(jpeg[:100])
    assert PhotoStore(store.root).recent(10) == []

@pytest.mark.parametrize("bad", ["../x", "", "a/b", "not-a-uuid"])
def test_rejects_bad_ids(store, bad):
    with pytest.raises(ValueError): store.original_path(bad)

def test_low_space(tmp_path):
    assert PhotoStore(tmp_path, min_free_bytes=2**62).has_space() is False
```
- [ ] **Step 3:** `pnpm --filter camera test` → FAIL (no module `booth.store`)
- [ ] **Step 4:** Implement `PhotoStore`; use Pillow's full decode to validate
- [ ] **Step 5:** Run again → PASS. Commit `feat: add workspace and photo storage`

---

### Task 3: Capture, recovery and API

**Files:** Create `booth/camera.py`, `booth/service.py`, `booth/api.py`; Test `tests/test_service.py`, `tests/test_api.py`

**Interfaces:** Consumes `PhotoStore`, `Photo`. Produces
```python
class CameraError(Exception): code: str    # offline, not_fired, download_failed, raw_mode
@dataclass
class CameraInfo: model: str; battery: int | None; warnings: list[str]; simulated: bool

class Camera(Protocol):
    def connect(self) -> CameraInfo
    def fire(self) -> str                # path on camera
    def list_files(self) -> list[str]
    def download(self, path: str) -> bytes
    def delete(self, path: str) -> None
    def close(self) -> None

class SimulatedCamera(Camera): mode: str; shots_fired: int
# modes: ok, offline, not_fired, download_fails_once, lost, slow

class Booth:
    def __init__(self, camera: Camera, store: PhotoStore)
    def capture(self, id: str, kind: str = "guest") -> Photo   # raises BoothError(code, message)
    def reconnect(self) -> None
    def status(self) -> dict    # never waits for a running capture
```

| Route | Success | Errors (`{"code","message"}`) |
|---|---|---|
| `GET /status` | connected, busy, model, battery, warnings, simulated, free_bytes, storage_low, photo_count, last_error | |
| `POST /capture` `{id, kind}` | Photo | 409 `busy`, `raw_mode`; 410 `lost`; 502 `not_fired`; 503 `offline`; 507 `storage_low`; 422 bad id |
| `GET /photos?limit=` | recent photos | |
| `GET /photos/{id}/original`, `/filtered` | JPEG | 404 |
| `PUT /photos/{id}/filtered?filter=` | Photo | 404, 413 over 30 MB, 415 not a JPEG |
| `POST /reconnect` | status | 409 `busy`, 503 `offline` |
| `POST /simulate` `{mode}` | 204 | 404 with the real camera |

**Capture order (never change it):** check space → take lock without waiting → if the id is already saved, return it → rescue any files already on the camera as `recovered` → `begin` → `fire` → `download` → `save_original` → `delete` on camera → release. If download fails: reconnect, `list_files`, download the file found; if none, `mark_lost` and raise `lost`. An id that is pending or lost never fires again; it only tries the rescue, then answers `lost`. If `fire` fails, still check `list_files` before deciding `not_fired`.

- [ ] **Step 1:** Write failing service tests
```python
def test_same_id_never_fires_twice(booth, cam):
    assert booth.capture(ID) == booth.capture(ID); assert cam.shots_fired == 1

def test_download_failure_is_recovered_without_refiring(booth, cam):
    cam.mode = "download_fails_once"
    assert booth.capture(ID).state == "saved"; assert cam.shots_fired == 1

def test_lost_photo_is_reported_and_never_refired(booth, cam):
    cam.mode = "lost"
    for _ in range(2):
        with pytest.raises(BoothError) as e: booth.capture(ID)
        assert e.value.code == "lost"
    assert cam.shots_fired == 1

def test_focus_failure_reports_not_fired(booth, cam):
    cam.mode = "not_fired"
    with pytest.raises(BoothError) as e: booth.capture(ID)
    assert e.value.code == "not_fired"

def test_camera_button_photo_is_kept_apart(booth, cam, store):
    cam.press_shutter_button(); photo = booth.capture(ID)
    assert photo.id == ID and photo.kind == "guest"
    assert [p.kind for p in store.recent(10)].count("recovered") == 1

def test_camera_copy_deleted_only_after_save(booth, cam, store, monkeypatch):
    monkeypatch.setattr(store, "save_original", Mock(side_effect=OSError))
    with pytest.raises(BoothError): booth.capture(ID)
    assert len(cam.list_files()) == 1
```
  Also: a second capture during `slow` raises `busy` while `status()` returns within 0.2s; low storage raises `storage_low` with `shots_fired == 0`; `offline` then `ok` works after the idle check without a restart
- [ ] **Step 2:** Run → FAIL, then implement. A background check every 5s, only when the lock is free, reconnects after a drop and never fires. The simulator draws a 6240x4160 JPEG containing the shot number
- [ ] **Step 3:** Write failing API tests: every row of the table; a request with any `Origin` header → 403; `Host: evil.example` → 400; allowed hosts are `localhost`, `127.0.0.1`, `camera`, `host.docker.internal`
- [ ] **Step 4:** Implement `api.py`. Settings: `BOOTH_CAMERA=fake|gphoto` (default `fake`), `BOOTH_DATA` (default `../../data`). Endpoints are plain `def`, so slow camera calls don't block status
- [ ] **Step 5:** `pnpm --filter camera test` → PASS. Commit `feat: add camera service with recovery`

---

### Task 4: Real camera

**Files:** Create `booth/gphoto.py`; Test `tests/test_gphoto.py`

**Interfaces:** Produces `GPhotoCamera(Camera)`, chosen by `BOOTH_CAMERA=gphoto`.

- [ ] **Step 1:** Write failing tests using a fake `gp.Camera`: libgphoto2 version is `2.5.34`; `GP_ERROR_MODEL_NOT_FOUND`, `GP_ERROR_IO_USB_CLAIM` and `GP_ERROR_IO` map to `offline`; a RAW image format raises `raw_mode` before firing; every `connect()` applies shutter 1/125, f/5.6, ISO 200, size `6240x4160` and `d359=3`, and a value the camera refuses becomes a warning; a capture error triggers the release sequence; busy before firing is retried and never fires twice; `capturedelay` above 0 is a warning
- [ ] **Step 2:** Implement. Follow "What the service must do" above and `scripts/camera_check.py`. Exposure comes from `BOOTH_SHUTTER`, `BOOTH_APERTURE` and `BOOTH_ISO`, with those defaults, because venues differ. Battery comes from the first number of `d36b`, or `None` if unreadable.
- [ ] **Step 3:** Run tests → PASS
- [ ] **Step 4:** With the X-T3 and the user's OK: `BOOTH_CAMERA=gphoto scripts/mac-camera.sh pnpm --filter camera dev`, then one `POST /capture`. Expected: state `saved`, 6240x4160, and nothing left on the camera
- [ ] **Step 5:** Commit `feat: support the X-T3 over USB`

---

### Task 5: Web app, secure routes and filters

**Files:** Create `apps/web` (Next.js, shadcn), `lib/filters.ts`, `lib/render.ts`, `lib/camera-client.ts`, `lib/guard.ts`, `lib/staff-auth.ts`, `app/api/**`; Test `tests/guard.test.ts`, `tests/staff-auth.test.ts`, `e2e/render.spec.ts`

**Interfaces:** Produces
```ts
// render.ts
export function outputSize(w: number, h: number, maxEdge: number): { width: number; height: number };
export function createRenderer(canvas: HTMLCanvasElement): {
  draw(image: ImageBitmap, filterId: FilterId): void;
  toJpeg(): Promise<Blob>;            // quality 0.92
  destroy(): void;
};
// guard.ts: true only for a local Host, and a matching Origin on non-GET requests
export function isAllowed(request: Request): boolean;
// staff-auth.ts
export function checkPin(pin: string, now: number): { ok: true; cookie: string } | { ok: false; retryAfter: number };
export function isStaff(request: Request, now: number): boolean;
```

Browser routes: `GET /api/health` (only `ready`, `simulated`), `POST /api/capture`, `GET /api/photos/[id]/original`, `PUT /api/photos/[id]/filtered`. Staff only: `POST /api/staff/login`, `GET /api/staff/status`, `GET /api/staff/photos`, `POST /api/staff/test-shot`, `POST /api/staff/reconnect`. `CAMERA_URL` is read when the server runs. Bodies are streamed. Guests can't choose `kind`.

- [ ] **Step 1:** Create the app. Copy `components.json` choices and theme variables from the old app; copy `lib/filters.ts` unchanged. Add shadcn button, badge, alert, toggle-group, spinner
- [ ] **Step 2:** Write failing tests: `isAllowed` rejects `Host: evil.example` and a foreign `Origin`; 5 wrong PINs give `retryAfter: 60`, and the right PIN is refused while locked; a staff cookie expires after 10 minutes and a changed one fails; each staff route returns 401 without a cookie; `outputSize(6240, 4160, 4096)` is `{ width: 4096, height: 2731 }`
- [ ] **Step 3:** Implement guards and routes. `STAFF_PIN` must be at least 4 digits, or the server refuses to start with a clear message. Compare in constant time; the cookie is HMAC-signed, httpOnly, SameSite=Strict
- [ ] **Step 4:** Write failing browser test: render a solid RGB(200, 80, 40) image. `none` stays within 2 per channel; `mono` gives equal channels within 2; every other filter differs from `none`; a 6240x4160 source gives at least 3600x2400
- [ ] **Step 5:** Implement `render.ts` from the filter, vignette and grain part of the old shader, without frames, green screen or slots. Limit size by the smallest of `MAX_TEXTURE_SIZE`, `MAX_RENDERBUFFER_SIZE` and `MAX_VIEWPORT_DIMS`; keep the grain fixed so the saved photo matches the screen
- [ ] **Step 6:** Tests → PASS. Send a 25 MB JPEG through the PUT route and compare SHA-256 both ways. Commit `feat: add web app, secure routes and filters`

---

### Task 6: Guest flow

**Files:** Create `lib/booth-machine.ts`, `components/booth/{booth,preview,countdown,review,message-screen}.tsx`, `app/page.tsx`; Test `tests/booth-machine.test.ts`, `e2e/guest.spec.ts`

**Interfaces:** Consumes Task 5 routes and renderer. Produces
```ts
type State =
  | { name: "start" }
  | { name: "countdown"; id: string; attempt: 1 | 2; retakeUsed: boolean }
  | { name: "capturing"; id: string; attempt: 1 | 2; retakeUsed: boolean }
  | { name: "review"; id: string; filter: FilterId; retakeUsed: boolean }
  | { name: "saving"; id: string; filter: FilterId }
  | { name: "done" }
  | { name: "failed"; retakeUsed: boolean }
  | { name: "host" };
type Event =
  | { type: "START" | "RETAKE" | "TRY_AGAIN"; id: string }
  | { type: "COUNTDOWN_DONE" | "CAPTURED" | "CAPTURE_FAILED" | "DONE" | "SAVED" | "IDLE" | "DONE_TIMEOUT" | "OFFLINE" | "RECOVERED" }
  | { type: "PICK"; filter: FilterId };
export function reduce(state: State, event: Event): State;   // events that don't fit the state change nothing
```

- [ ] **Step 1:** Write failing reducer tests: full happy path; second `START` ignored; second `DONE` ignored; first failure → `failed`, failure after `TRY_AGAIN` → `host`; `RETAKE` allowed once; `IDLE` in `review` → `saving` with the current filter; `IDLE` in `failed` → `start`; `OFFLINE` applies only in `start`, `countdown` and `failed`; `RECOVERED` leaves only `host`
- [ ] **Step 2:** Implement the reducer → PASS
- [ ] **Step 3:** Write failing browser tests with a fake webcam and the simulator:
  - full flow: Start, choose Mono, Done, "Thank you!", back to Start after 5s; original and filtered files exist
  - `not_fired` once → "Let's try that again"; twice → "Please get the host"; returns to Start after recovery
  - no touch in review for 45s → saved and back to Start, and the old photo is gone from the page
  - webcam ends → "Preview unavailable", a photo still works, and the preview returns by itself
  - double-tap Start → `photo_count` rises by 1
  - 1280x800 and 1920x1080: no scrolling, all buttons at least 64px high
- [ ] **Step 4:** Build the screens:
  - 3-2-1 at one second each; preview mirrored, photo not
  - choose the video device whose label contains "Cam Link", otherwise the default; retry every 5s when lost; ask for 1920x1080
  - poll health every 3s; leave `host` only after 10s and two healthy checks in a row
  - a failed filtered save retries twice, then still shows "Thank you!", because the original is safe
  - "Simulated camera" badge always visible in simulator mode; respect reduced motion; announce screen changes to screen readers
- [ ] **Step 5:** Tests → PASS. Take screenshots at both sizes and look at them. Commit `feat: add guest photo flow`

---

### Task 7: Staff screen

**Files:** Create `components/staff/{pin-pad,dashboard,corner-hold}.tsx`, `app/staff/page.tsx`; Test `e2e/staff.spec.ts`

- [ ] **Step 1:** Write failing browser tests: holding the top-right corner 3s opens the PIN pad and 1s doesn't; it works only on the `start` and `host` screens; a wrong PIN shows an error; the sixth try shows a wait message; the right PIN shows camera, preview, battery, storage, photo count, warnings and last error; Test shot adds a `staff` photo; Reconnect clears a simulated `offline`; no touch for 60s returns to the booth
- [ ] **Step 2:** Build with on-screen number buttons. Show the 12 newest photos; mark `recovered` ones and those without a filtered copy
- [ ] **Step 3:** Tests → PASS. Commit `feat: add staff screen`

---

### Task 8: Docker

**Files:** Create both Dockerfiles, `.dockerignore`, `.env.example`, `compose.yaml`, `compose.mac-usb.yaml`, `scripts/docker-smoke.sh`, `README.md`

- [ ] **Step 1:** Web: multi-stage, `output: "standalone"`, `outputFileTracingRoot` at the repo root, copying `public` and `.next/static`. Camera: `python:3.13-slim` with uv and a locked install. Both run as a non-root user and have health checks
- [ ] **Step 2:** `compose.yaml`: web on `127.0.0.1:3000:3000`; camera unpublished, `BOOTH_CAMERA=fake`, `./data:/data`; web waits for a healthy camera. `compose.mac-usb.yaml`: turns the camera container off and sets `CAMERA_URL=http://host.docker.internal:8000`
- [ ] **Step 3:** `docker-smoke.sh`: build, start, capture through port 3000, restart, confirm the same photo by SHA-256, confirm port 8000 is closed, shut down. Expected: `SMOKE OK`
- [ ] **Step 4:** README: start commands, camera settings, staff PIN, where photos are, how to run the X-T3 on a Mac
- [ ] **Step 5:** With the X-T3 and the user's OK, run web in Docker plus the service on the Mac, and take one photo through the screen. Commit `feat: run both apps in docker`

---

### Task 9: Raspberry Pi 5 (when the user has it ready)

**Files:** Create `compose.pi.yaml`, `scripts/pi/{kiosk.desktop,99-fuji.rules}`, `docs/pi-setup.md`

- [ ] **Step 1:** `compose.pi.yaml`: `BOOTH_CAMERA=gphoto`, mount `/dev/bus/usb`, `device_cgroup_rules: ["c 189:* rmw"]`, `restart: unless-stopped`, never `privileged`. The udev rule gives USB vendor `04cb` to the container's group
- [ ] **Step 2:** Setup guide: Docker, turning off `gvfs-gphoto2-volume-monitor`, Chromium kiosk at `http://localhost:3000` with camera access allowed for that address only, screen sleep off
- [ ] **Step 3:** On the Pi: both images build; one photo works; unplug and reconnect USB works
- [ ] **Step 4:** `vcgencmd get_throttled` prints `throttled=0x0` after 20 flash photos with everything connected. If not, stop and ask. A powered hub may carry the Cam Link or touchscreen, but the camera stays plugged straight into the Pi
- [ ] **Step 5:** Measure time from Done to "Thank you!"; tell the user if it is over 5s
- [ ] **Step 6:** Pull the power during a session, restart: the booth returns by itself and earlier photos open
- [ ] **Step 7:** Three-hour run, one photo every 2 minutes: 90 photos, none missing. Commit `feat: add Raspberry Pi setup`
