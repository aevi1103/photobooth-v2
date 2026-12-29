# Photo booth v2

Guests take a real flash photo with a Fujifilm X-T3, pick a filter and finish by themselves.

- `apps/web`: guest and staff screens, filters (Next.js)
- `apps/camera`: camera, photo files and database records (Python)
- PostgreSQL in Docker: compressed photos and their records, camera settings, custom filters, the event and the theme

## Start with a simulated camera

Needs Docker.

```bash
cp .env.example .env    # then set STAFF_PIN and POSTGRES_PASSWORD
docker compose up --build
```

Open http://localhost:3000 in Chrome. The live preview and the photos both come from the camera over USB; no HDMI cable or capture card is needed. The preview pauses for about a second while a photo is taken.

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

- **Camera** tab: aperture, ISO, shutter (up to 1/250, the fastest that works with flash) and brightness. Brightness is added by the app to what guests see and save, never to the original. The countdown before each photo (3 to 10 seconds) is here too; it beeps once a second through the computer's speakers
- **Filters** tab: every filter with a preview on the newest photo. The checkbox decides whether guests can pick it at this event; Original is always on. **Default filter** is the one guests start with, and the one saved if they pick nothing; if it is turned off or deleted, they start with Original. Touch a row to open its preview and settings
  - Up to 20 custom filters with Fujifilm recipe settings (Film Simulation, Dynamic Range, Grain Effect, Color Chrome Effect, WB, Highlight, Shadow, Color, Sharpness, Noise Reduction, Exposure Compensation). Guests see them after the built-in ones and swipe sideways for more
  - Double-tap a slider to set it to 0, or type a value in its box. **Reset all** clears every setting of that filter
  - The looks are the app's own estimates, applied to the finished JPEG. They are not Fujifilm's processing. Keep the camera itself on Provia/Standard and Auto WB, or its look is added twice

- **Event** tab: a title, details and an image (JPEG, PNG or WebP) for the start screen. With an image, the event covers the live picture until a guest touches the screen. Without one, the text goes over the live picture. The image is also on the thank you screen, which counts down 5 seconds to the next guest
- **Theme** tab: dark or light, any main color (color picker, quick colors or a code like `#c70036`), corners, and for the guest screens the heading font, text font (Google Fonts) and text size. The fonts are downloaded when the app is built, so the booth needs no internet for them. Text on the main color turns black or white by itself, whichever is easier to read
- **Collage** tab: guests get one photo, or a collage of 2 to 4 taken one after another with one touch. Choose the frame design (plain, rounded photos, inner line, film strip), border (0 to 8 mm), and a color or your own photo as the background
  - The result is one 4x6 inch print at 600 dpi with the same strip twice; cut it down the middle. The event title goes below the photos in the theme's heading font
  - For full-size strips choose 4x6 paper and borderless in the print window
- **Photos** tab: touch a photo or collage to see it large, print it on 4x6 inch paper or download it. A photo has the guest's filter; the untouched original stays in `data/photos/`

- **Logs** tab: what the camera service did, newest first: connections, photos, refused camera settings and errors. It keeps the last 200 lines and starts over when the service restarts. **Camera service** next to it shows whether the service answers; **Camera** shows whether it reaches the camera

The staff screen closes after a minute without a touch or a key, and unsaved changes are dropped. Changes reach guests after **Save**. They are kept in the database.

## Photos

| Where | What |
|---|---|
| `data/photos/` | The untouched full-size original of every photo, as a backup, and every collage |
| Database | A compressed copy of every photo (up to 3600x2400, made with ffmpeg) with the guest's filter; time, type and filter; camera, countdown and collage settings, custom filters, the event with its image, and the theme |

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
pnpm lint     # Biome, the app's own rules and formatting; pnpm --filter web format fixes what it can
pnpm test     # all tests, including the browser tests; needs Docker
pnpm coverage # code coverage of the unit tests; open apps/web/coverage/index.html and apps/camera/coverage/index.html
pnpm smoke    # the Docker setup; needs port 3000 free
```

The web app keeps each feature in `apps/web/features/<feature-name>/` and shared code in `components/`, `hooks/` and `lib/`. The rules are in [the feature-structure skill](.claude/skills/feature-structure/SKILL.md), and `pnpm lint` checks them.

The browser tests need Chromium once: `pnpm --filter web exec playwright install chromium`.
