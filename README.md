# Photo booth v2

Guests take a real flash photo with a Fujifilm X-T3, pick a filter and finish by themselves.

- `apps/web`: guest and staff screens, filters (Next.js)
- `apps/camera`: camera, photo files and database records (Python)
- PostgreSQL in Docker: compressed photos and their records, camera settings and custom filters

## Start with a simulated camera

Needs Docker.

```bash
cp .env.example .env    # then set STAFF_PIN and POSTGRES_PASSWORD
docker compose up --build
```

Open http://localhost:3000 in Chrome and allow the camera. The live preview uses the Cam Link or a webcam.

## Start with the X-T3 on a Mac

Docker on a Mac cannot reach USB devices, so the camera service runs outside Docker. It also needs [uv](https://docs.astral.sh/uv/), pnpm and ffmpeg (`brew install ffmpeg`).

```bash
# Terminal 1. Keeps stopping macOS's own camera program (ptpcamerad) while it runs.
pnpm camera:mac

# Terminal 2
docker compose -f compose.yaml -f compose.mac-usb.yaml up --build
```

**Camera setup**

- Plug the camera **straight into the Mac**. Through a USB hub about 1% of requests failed
- Connection mode: USB Tether Shooting Auto
- Mechanical shutter, manual exposure, JPEG Fine. RAW is refused
- Flash on **manual** power. TTL gave uneven brightness
- While connected, the camera ignores its dials. Set shutter, aperture and ISO on the staff screen, **Camera** tab. The values in `.env` are used only until you save there
- At the venue, set the flash power on the flash, then use **Test shot** and the **Camera** tab
- Keep the battery full or use external power: a photo not yet downloaded is lost if the camera loses power

## Staff screen

Hold the top right corner of the start screen for 3 seconds, then enter `STAFF_PIN`. It shows the camera, battery, storage and newest photos, and has **Test shot** and **Reconnect camera**.

- **Camera** tab: aperture, ISO, shutter (up to 1/250, the fastest that works with flash) and brightness. Brightness is added by the app to what guests see and save, never to the original
- **Filters** tab: up to 20 custom filters with Fujifilm recipe settings (Film Simulation, Dynamic Range, Grain Effect, Color Chrome Effect, WB, Highlight, Shadow, Color, Sharpness, Noise Reduction, Exposure Compensation), previewed on the newest photo. Guests see them after the built-in ones and swipe sideways for more
  - Double-tap a slider to set it to 0, or type a value in its box. **Reset all** clears every setting of the selected filter
  - The looks are the app's own estimates, applied to the finished JPEG. They are not Fujifilm's processing. Keep the camera itself on Provia/Standard and Auto WB, or its look is added twice

Changes reach guests after **Save**. They are kept in the database.

## Photos

| Where | What |
|---|---|
| `data/photos/` | The untouched full-size original of every photo, as a backup |
| Database | A compressed copy of every photo (up to 3600x2400, made with ffmpeg) with the guest's filter; time, type and filter; camera settings and custom filters |

Nothing is deleted automatically. Below 2 GB free, the booth stops taking photos.

Compressing runs in the background about a second after each photo. A filtered photo waits in `data/photos/` until its copy is in the database. If the database stops during an event, photos are still taken, and everything is added when it returns.

After each event, copy `data/` and back up the database:

```bash
docker compose exec -T db pg_dump -U booth booth > booth-backup.sql
```

`docker compose down` keeps the database. **`docker compose down -v` deletes it**, with your settings and filters.

## Develop and test

```bash
pnpm install
pnpm dev      # both apps, simulated camera, PIN 1234; needs .env and Docker
pnpm test     # all tests, including the browser tests; needs Docker
pnpm smoke    # the Docker setup; needs port 3000 free
```

The browser tests need Chromium once: `pnpm --filter web exec playwright install chromium`.
