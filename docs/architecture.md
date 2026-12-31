# Photobooth architecture

As of 29 December 2026.

## Overview

The photobooth lets guests take a flash photo with a Fujifilm X-T3, pick a filter and finish without staff. Everything needed to take and keep a photo runs on the booth computer. The internet is used only to share photos with customers and guests.

The repository is a Turborepo monorepo with three apps and one shared package:

| Part | Role | Built with | Runs on |
| --- | --- | --- | --- |
| `apps/web` | Guest and staff screens, filters, collages | Next.js 16, React 19, WebGL | Booth, port 3000 |
| `apps/camera` | Controls the camera, owns photos and records | Python 3.13, FastAPI, libgphoto2, ffmpeg | Booth, port 8000 |
| `apps/gallery` | Website where customers see their event (optional) | Next.js 16, Neon Postgres, Vercel Blob | Vercel |
| `packages/photos` | Photo grid, dialog, print and share menu | React | Used by both web apps |

Four rules shape the design:

- A photo is never lost once the shutter has fired.
- The flash never fires twice for one press.
- Guests never wait for the database or the internet.
- The untouched original is always kept.

## System architecture

The camera service is the only part that touches the camera, the photo files and the booth database.

```mermaid
flowchart TB
  xt3["Fujifilm X-T3"]
  subgraph booth["Booth computer"]
    browser["Booth browser<br/>guest and staff screens, filters, collages"]
    web["Web app, port 3000<br/>checks host, origin and PIN"]
    camera["Camera service, port 8000<br/>capture, recovery, settings, compression, sharing"]
    disk[("Photo folder data/<br/>untouched originals")]
    db[("PostgreSQL<br/>records, settings, compressed copies")]
  end
  subgraph online["Online, optional"]
    gallery["Customer gallery on Vercel<br/>checks links, signs file addresses"]
    neon[("Neon Postgres<br/>links, events, photo records")]
    blob[("Vercel Blob, private<br/>shared photos and thumbnails")]
  end
  phone["Customer phone"]
  browser --> web --> camera
  camera <-->|USB| xt3
  camera --> disk
  camera --> db
  camera -->|"links and records, with BOOTH_KEY"| gallery
  camera -->|"photo files, by signed address"| blob
  gallery --> neon
  phone --> gallery
  phone -->|signed addresses| blob
```

All traffic between the booth and the internet starts at the booth. The gallery never connects back to it, so the booth needs no public address.

## Components

### Camera service (`apps/camera/booth`)

One Python process owns the camera, the photo files and the booth database. The web app reaches all three only through its HTTP API.

| Module | Responsibility |
| --- | --- |
| `api.py` | HTTP routes, input checks, error codes, startup from environment variables |
| `service.py` | `Booth`: capture, reconnect, recovery, settings, current event |
| `camera.py`, `gphoto.py` | The camera interface, the simulated camera and the real X-T3 |
| `live.py` | Live picture, taken only while someone watches |
| `store.py` | Originals on disk, photo records, compressed copies |
| `db.py`, `settings.py`, `events.py`, `event_image.py` | Schema, connection, and staff-managed data |
| `staff_pin.py` | Saves and checks the staff PIN; its hash never leaves the service |
| `audit.py` | Records sign-ins and staff changes |
| `sharing.py`, `cloud.py` | Keeps the online copy equal to what staff share |

Four background threads run beside the request handlers:

| Thread | Interval | Job |
| --- | --- | --- |
| `camera-check` | 5 s | Sends waiting records to the database, reconnects, collects photos left on the camera |
| `live-picture` | Continuous while watched | Reads preview frames; stops 3 s after the last viewer |
| `compress` | 1 s | Writes compressed copies into the database |
| `sharing` | 10 s, or when woken | Uploads and removes online photos |

Two locks keep camera access safe. The capture lock allows one photo at a time and refuses a second press with `busy`. The USB lock is held for every camera call, so a capture waits for a preview frame to finish.

### Booth web app (`apps/web`)

The browser talks only to Next.js, whose `/api` routes check each request and stream it to the camera service.

- **Guest flow:** a pure reducer in `features/booth/lib/booth-machine.ts` holds the screen state. Events that do not fit the current screen change nothing, so a double tap is harmless.
- **Filters and collages:** rendered in the browser with a WebGL shader and canvas, then uploaded as a JPEG. The server never applies a filter.
- **Staff screens:** `/staff` and `/gallery`, behind a PIN.
- **State:** Zustand. `stores/session-store.ts` is global and knows whether staff are signed in. Every other store belongs to a feature, in `features/<name>/stores/`, and is made by a `StoreProvider` when its screen opens. Leaving a screen therefore drops unsaved changes, and requests on the server never share a store. State that only one component uses stays in `useState`.
- **Code layout:** one folder per feature under `features/`. Custom Biome rules in `lint/` enforce the structure.

### Customer gallery (`apps/gallery`)

A separate Next.js app on Vercel, so no booth or staff code is online. It has two sides:

- **For customers and guests:** `/g/[token]` opens an event, `/p/[token]` a single photo.
- **For the booth:** `/api/booth/links`, `/events`, `/photos` and `/files`, protected by `BOOTH_KEY`.

A daily job at 9:00 UTC, `/api/clean-up`, deletes online photos that no working link shows, except those staff uploaded by hand.

## Key flows

### Guest session

A guest cannot get stuck: every screen either moves on by itself or returns to Start.

```mermaid
stateDiagram-v2
  state "Pick a filter" as Review
  state "Thank you" as Done
  state "Get the host" as Host
  [*] --> Start
  Start --> Countdown
  Countdown --> Capturing
  Capturing --> Countdown: next collage photo
  Capturing --> Review
  Review --> Countdown: one retake
  Review --> Saving
  Saving --> Done
  Done --> Start: after 5 seconds, or 30 with a QR code
  Capturing --> Failed: no photo
  Failed --> Countdown: try again
  Failed --> Start: 45 seconds without a touch
  Capturing --> Host: fails again
  Start --> Host: camera offline
  Countdown --> Host: camera offline
  Failed --> Host: camera offline
  Host --> Start: camera back
```

A collage repeats Countdown and Capturing until it has all its photos. After 45 seconds without a touch, the filter screen saves the current choice and Failed returns to Start. If the camera goes offline at Start, Countdown or Failed, the guest is asked to get the host.

### Capture

The browser creates the photo's id, so repeating a request returns the same photo and never fires again.

```mermaid
flowchart TB
  press["Browser asks for a photo<br/>a saved id returns its photo"] --> check["Check space and lock"]
  check -->|not ready| refused["Refused: storage_low or busy"]
  check --> collect["Empty the camera, record as pending"]
  collect --> fire["Fire the shutter"]
  fire -->|error| retry["Fire again, 3 attempts in all<br/>only if the shutter counter and file list show no photo"]
  retry -->|try again| fire
  fire --> download["Download the JPEG and decode every pixel"]
  download -->|failed| reconnect["Reconnect and download again, never fire"]
  reconnect -->|downloaded| save
  reconnect -->|file gone| lost["Marked lost"]
  download --> save["Save the original to disk and answer<br/>then delete it from the camera"]
```

A photo found on the camera without a known press, such as one taken with the camera's own button, is saved as `recovered`.

### Filter and compression

1. The browser loads the original and draws the chosen look with WebGL.
2. On **Done**, it uploads the result as a JPEG. A collage is one 4x6 inch print at 600 dpi, and each of its photos is then saved with the filter too.
3. The camera service writes `filtered.jpg`, updates the record and answers.
4. In the background, ffmpeg makes the compressed copy, the copy goes into the database, and `filtered.jpg` is removed.

### Live picture

1. The browser opens `/api/preview`, which streams `/preview` from the camera service.
2. Each JPEG frame follows its length in 4 bytes. A length of 0 means no frame for a second.
3. The browser draws only the newest complete frame, so a slow screen skips frames and does not fall behind.
4. The picture pauses during a capture, because the camera does one thing at a time.

### Sharing with a customer

1. Staff press **Share event**. The camera service makes a random token and sends only its hash to the gallery.
2. The `sharing` thread compares what should be online with what is, and handles the difference.
3. For each photo, the gallery returns a signed upload address. The booth sends the file straight to Vercel Blob, then saves its record.
4. The customer opens the link and presses **Open gallery**. One database update ties the link to that browser.
5. The gallery lists the event's photos with signed addresses, and the phone loads the files from Blob.

Only guest photos with a filter and collages upload by themselves. Staff can upload any other photo by hand. A single-photo QR code from staff works on any phone for 7 days.

### A guest's own link

1. After the finished picture is saved, the thank-you screen asks for a link (`/api/photos/[id]/guest-link`). Without internet there is none, and the guest is only thanked.
2. The camera service adds a link with `open_hours` 24 and answers at once, without the lock that uploads hold. The `sharing` thread then uploads the picture.
3. The guest scans the code. Until the picture is online, `/p/[token]` reloads every 5 seconds.
4. The first time the page shows the picture, one database update sets the link to expire 24 hours later. Opening it again changes nothing. A link that is never opened expires after 7 days.
5. Once the link has expired, the booth removes the online copy, unless a shared event or staff still need it. If staff take a photo out, its guest link no longer keeps it online.

## Data and storage

The original on disk is the source of truth for a photo. The booth database holds its record and a smaller copy, and the cloud holds only what staff share and the finished pictures of guests with a working link.

| Store | Contents | Notes |
| --- | --- | --- |
| `data/photos/<id>/original.jpg` | Untouched original, or a finished collage | Written to a temporary file, synced, then renamed |
| `data/photos/<id>/filtered.jpg` | Filtered photo waiting for compression | Removed once its copy is in the database |
| `data/sharing.json` | Last known links and online photos | Lets the booth start without internet |
| PostgreSQL 18 on the booth | Records, compressed copies, events, settings | Docker volume `postgres` |
| Neon Postgres | Online records and links | Reached only by the gallery |
| Vercel Blob (private) | `<id>.jpg` and `<id>-small.jpg` | Opened only through signed addresses |

### Booth database

| Table | Key columns | Purpose |
| --- | --- | --- |
| `photos` | `id`, `state`, `kind`, `filter`, `event_id`, `cloud`, `orientation` | One record per photo or collage |
| `images` | `photo_id`, `jpeg` | Compressed copy, up to 3600 px on the long side, with the guest's filter |
| `events` | `id`, `title`, `date`, `details`, `image` | Events that staff prepare |
| `settings` | `value` (JSON, one row) | Exposure, orientation, countdown, collage, filters, current event, theme |
| `staff_pin` | `hash` (one row) | Salted scrypt hash of the PIN that staff chose; empty until then |
| `audit_log` | `at`, `action`, `details` | Sign-ins and staff changes. Kept for good; the app has no way to change or delete entries |
| `event_images` | `id`, `webp` | Start screen, collage background and frame pictures |

Photo values that drive behavior:

- **`state`:** `pending`, `saved` or `lost`.
- **`kind`:** `guest`, `staff` (test shot), `recovered` (found on the camera) or `collage`.
- **`cloud`:** `upload` or `leave-out` when staff chose by hand, otherwise empty.
- **`orientation`:** `landscape`, `portrait` (the middle of a level camera's picture), `portrait-left` or `portrait-right` (the camera is mounted on that side). Set at the press, so a new setting never changes older photos. The file on disk stays as the camera made it; `/photos/{id}/original` and the compressed copy are upright.

### Online database

| Table | Key columns | Purpose |
| --- | --- | --- |
| `events` | `id`, `name` | The name customers see |
| `links` | `token_hash`, `event_id` or `photo_id`, `one_time`, `open_hours`, `expires_at`, `device_hash` | Access to one event or one photo |
| `photos` | `id`, `event_id`, `in_gallery`, `by_hand` | What is online, and whether the event link shows it |

There is no migration tool. Both schemas are repeatable SQL: the booth runs its own at every start, and the gallery runs `schema.sql` before every build.

## Security and failure handling

### Access control

| Boundary | Protection |
| --- | --- |
| Browser to booth web app | Published on `127.0.0.1` only; checks the `Host` header, and `Origin` on every request that is not a GET |
| Staff routes | PIN of 4 to 12 digits; the one from `.env` only allows choosing a new one; 5 wrong tries lock it for 60 s; signed, HTTP-only cookie that ends 10 minutes after the last request |
| Web app to camera service | Not published by Docker; refuses any request with an `Origin` header and unknown hosts |
| Booth to gallery | `BOOTH_KEY` bearer token, compared in constant time; never sent to the file store |
| Customer to gallery | 32-byte random link; only its SHA-256 hash is stored; an event link stays with the first browser that opens it; a guest's link ends 24 hours after it is opened |
| Customer to photo files | Private store; signed addresses last at most 6 hours and never outlive the link |

The database password and Blob token for the online copy exist only on Vercel. If the booth is lost, changing `BOOTH_KEY` on Vercel cuts it off.

### What happens when something fails

| Failure | Behavior |
| --- | --- |
| Autofocus fails | Checks the shutter counter and file list, and fires again only if no photo was taken; 3 attempts in all |
| Download fails | Reconnects and downloads the same file again; never fires again |
| Camera disconnects | Guests see the host screen; the service reconnects and collects any photo left on the camera |
| Booth database stops | Photos are still taken; records and compressed copies wait and are added later. Settings cannot be saved |
| Less than 2 GB free | New photos are refused with `storage_low` |
| Internet stops | Uploads wait; taking photos is unaffected |
| Power is cut while saving | A file is complete or absent; at the next start, unrecorded photos are found on disk and recorded |
| Saving the filtered photo fails | Tried 3 times, then the guest is thanked anyway; the original is already safe |

One loss cannot be prevented in software: a photo that is still in the camera's memory is gone if the camera loses power before the download.

## Running and deployment

The booth runs in Docker Compose, except the camera service on a Mac: Docker Desktop cannot reach USB devices.

| Setup | Command | Camera service |
| --- | --- | --- |
| Simulated camera | `docker compose up --build` | In Docker |
| Real X-T3 on a Mac | `pnpm camera:mac`, then `docker compose -f compose.yaml -f compose.mac-usb.yaml up --build` | On the Mac |
| Raspberry Pi with the X-T3 | `compose.yaml` with `compose.pi.yaml`, see [pi-setup.md](pi-setup.md) | In Docker |
| Development | `pnpm dev` (simulated) or `pnpm dev:mac` (X-T3) | On the computer |
| Customer gallery | Vercel, with root directory `apps/gallery` | Not used |

### Configuration

| Variable | Used by | Purpose |
| --- | --- | --- |
| `STAFF_PIN` | Web | First staff PIN, until staff choose their own; the web app does not start without a valid one |
| `CAMERA_URL` | Web | Address of the camera service |
| `BOOTH_CAMERA` | Camera | `fake` or `gphoto` |
| `BOOTH_DATA`, `DATABASE_URL`, `POSTGRES_PASSWORD` | Camera | Photo folder and booth database |
| `BOOTH_SHUTTER`, `BOOTH_APERTURE`, `BOOTH_ISO` | Camera | Exposure until staff save their own |
| `GALLERY_URL`, `BOOTH_KEY` | Camera | Turn sharing on; both are needed |
| `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `BOOTH_KEY`, `CRON_SECRET` | Gallery | Neon, Blob, booth access and the daily job |

### Tests

| Command | Covers |
| --- | --- |
| `pnpm test` | Pytest, Vitest and Playwright, with a throwaway PostgreSQL in Docker |
| `pnpm lint` | Biome, Ruff and the project's own structure rules |
| `pnpm smoke` | The Docker setup from start to finish |

The simulated camera can be switched to fail in several ways, such as `offline`, `not_fired` and `lost`, so failure paths are tested without hardware.

## Design decisions and limits

### Decisions

| Decision | Reason | Cost |
| --- | --- | --- |
| Booth runs locally, not online | Photos must not depend on venue internet | Sharing needs a second, online app |
| Live picture over USB, not HDMI | HDMI gave only about 450 lines of detail in photo mode | The picture pauses during a capture |
| Separate Python camera service | Only one part depends on libgphoto2 | Two languages in one repository |
| Filters run in the browser | The guest sees exactly what is saved | Needs WebGL; size is limited by the graphics hardware |
| Originals on disk, copies in PostgreSQL | Photos survive a database outage | A backup needs both `data/` and a database dump |
| Signed uploads straight to Blob | Vercel accepts at most 4.5 MB in a request | Two extra steps per file |

### Known limits

- **The Raspberry Pi setup is untested on a real Pi.** `compose.pi.yaml` passes the USB camera through; the checks are in [pi-setup.md](pi-setup.md#8-test-before-an-event).
- **Nothing is deleted automatically on the booth.** Staff must free space before the disk falls below 2 GB.
- **New photos follow the current event.** If staff forget to switch, a shared previous event shows the new guests' photos to the wrong customer.
- **Turning off a link is not instant for open galleries.** An address already loaded works for up to 6 hours, while the photo is online.
- **Staff sessions and PIN locks are in memory.** Restarting the web app resets both.
- **Schema changes must be repeatable.** Add a migration tool once one is not.
