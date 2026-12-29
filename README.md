# Photo booth v2

Guests take a real flash photo with a Fujifilm X-T3, pick a filter and finish by themselves.

- `apps/web`: guest and staff screens, filters (Next.js)
- `apps/camera`: camera and photo files (Python)

## Start with a simulated camera

Needs Docker.

```bash
cp .env.example .env    # then set STAFF_PIN
docker compose up --build
```

Open http://localhost:3000 in Chrome and allow the camera. The live preview uses the Cam Link or a webcam.

## Start with the X-T3 on a Mac

Docker on a Mac cannot reach USB devices, so the camera service runs outside Docker. It also needs [uv](https://docs.astral.sh/uv/) and pnpm.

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
- **Filters** tab: up to 8 custom filters, with a Fujifilm-style white balance shift (red, green, blue, -9 to +9), previewed on the newest photo. Guests see them after the built-in ones

Changes reach guests after **Save**. They are kept in `data/settings.json`.

## Photos

Everything is in `data/`: the full-size original of every photo, and the filtered copy. Nothing is deleted automatically. Copy the folder after each event. Below 2 GB free, the booth stops taking photos.

## Develop and test

```bash
pnpm install
pnpm dev      # both apps, simulated camera, PIN 1234
pnpm test     # all tests, including the browser tests
pnpm smoke    # the Docker setup; needs port 3000 free
```

The browser tests need Chromium once: `pnpm --filter web exec playwright install chromium`.
