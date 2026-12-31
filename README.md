# Photo booth v2

Guests take a real flash photo with a Fujifilm X-T3, pick a filter and finish by themselves.

- `apps/web`: guest and staff screens, filters (Next.js)
- `apps/camera`: camera, photo files and database records (Python)
- `apps/gallery`: the website where customers see the photos of their event (Next.js, on Vercel). Optional
- `packages/photos`: the photo gallery that both web apps use
- PostgreSQL in Docker: compressed photos and their records, camera settings, custom filters, the events and the theme

How the parts work together: [docs/architecture.md](docs/architecture.md).

## Start with a simulated camera

Needs Docker.

```bash
cp .env.example .env    # then set STAFF_PIN and POSTGRES_PASSWORD
docker compose up --build
```

Open http://localhost:3000 in Chrome. The live preview and the photos both come from the camera over USB; no HDMI cable or capture card is needed. The preview pauses for about a second while a photo is taken.

To give the booth its own window and icon, press **Install** in Chrome's address bar. Docker must still be running: the installed app does not work without it.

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
- While connected, the camera ignores its dials. Set shutter, aperture and ISO on the staff screen, under **Camera > Exposure**. The values in `.env` are used only until you save there
- At the venue, set the flash power on the flash, then use **Test shot** and **Camera > Exposure**
- Keep the battery full or use external power: a photo not yet downloaded is lost if the camera loses power

## Start on a Raspberry Pi

The Pi is the booth computer for events. Follow [docs/pi-setup.md](docs/pi-setup.md).

## Staff screen

Hold the top right corner of the start screen for 3 seconds, or press Ctrl/Cmd + Shift + L on any booth screen, then enter the staff PIN by touch or with the number keys. **Test shot** and **Reconnect camera** are always at the top.

The menu on the left has four groups: **Booth**, **Camera**, **Guests** and **Event**. Touch a group to see its pages. A warning sign on **Booth** means that **Status** shows a problem, such as a disconnected camera. **Compact**, at the bottom of the menu, makes the staff screen denser; its buttons are then smaller to touch. The booth computer remembers it.

The first time, enter `STAFF_PIN` from `.env`. The booth then asks for a new PIN of 4 to 12 digits, and does not open the staff screen or the gallery without it. The new PIN is kept in the database as a salted hash, and `STAFF_PIN` no longer works. If the PIN is forgotten, run this and start again with `STAFF_PIN`:

```bash
docker compose exec db psql -U booth -c 'DELETE FROM staff_pin'
docker compose restart camera    # on a Mac with the X-T3: restart pnpm camera:mac
```

- **Booth > Audit log**: every sign-in, wrong PIN and change that staff made, newest first, with the old and new values: settings, filters, events, the PIN, and photos moved, uploaded or shared. It stays in the database and shows the last 200 entries. Everybody uses the same PIN, so it tells what happened and when, not who did it. Test shots are not in it
- **Booth > Staff PIN**: change the PIN. It needs the current one
- **Booth > Status**: the live picture, camera, battery, storage, warnings and the last error
- **Camera > Exposure**: aperture, ISO, shutter (up to 1/250, the fastest that works with flash) and brightness. Brightness is added by the app to what guests see and save, never to the original.
- **Camera > Orientation**: landscape or portrait photos. It applies to new photos after **Save**; older ones stay as they are, and the originals in `data/photos/` are never cropped or turned
  - **Level**: portrait photos are the upright middle of the picture, about 44% of it. That is still enough for a sharp 4x6 inch print
  - **On its left side** or **On its right side**, seen from behind the camera: the whole picture is turned upright. The live picture beside it shows at once whether the side is right
  - Collage strips and frames fill their boxes with the middle of each photo, so a strip cuts off the top and bottom of portrait photos. The grid of a full print follows the orientation
  - Choosing a frame image or its orientation in **Guests > Capture mode** changes this setting too. You can change it back here
- **Guests > Countdown**: 3 to 10 seconds before each photo. It beeps once a second through the computer's speakers
- **Guests > Filters**: every filter with a preview on the newest photo. The checkbox decides whether guests can pick it at this event; Original is always on. **Default filter** is the one guests start with, and the one saved if they pick nothing; if it is turned off or deleted, they start with Original. Touch a row to open its preview and settings, and **Set as default** there. Hover over it with a mouse for a larger preview. Right-click or long-press it for **Open**, **Set as default** and, for a custom filter, **Delete**. Setting a default also turns that filter on
  - Up to 20 custom filters with Fujifilm recipe settings (Film Simulation, Dynamic Range, Grain Effect, Grain Size, Color Chrome Effect, Color Chrome FX Blue, WB, Highlight, Shadow, Color, Sharpness, Noise Reduction, Clarity, Exposure Compensation). **Glare** adds the orange light leak of a disposable camera on the right side. Guests see them after the built-in ones and swipe left or right on their photo to go from one filter to the next
  - **Clarity** above 0 adds punch, below 0 gives a soft glow. **Grain Size** Small is finer and stronger. It shows in the full-size photo; on the smaller preview it looks almost like Large
  - Double-tap a slider to set it to 0, or type a value in its box. **Reset all** clears every setting of that filter
  - The looks are the app's own estimates, applied to the finished JPEG. They are not Fujifilm's processing. Keep the camera itself on Provia/Standard and Auto WB, or its look is added twice

- **Event > Events**: all your events. Add them ahead of time with a name, date, details and an image (JPEG, PNG or WebP) for the start screen. The image can be landscape, portrait or square: guests see all of it, and the text gets the room beside it
  - Press **Use this event** before each event: guests see its text and image, and new photos belong to it. **Stop using** goes back to no event
  - With an image, the event covers the live picture until a guest touches the screen. Without one, the text goes over the live picture. The image is also on the thank you screen, which counts down 5 seconds to the next guest
  - Only an event without photos can be deleted, and not while it is in use or shared
- **Event > Theme**: dark or light, any main color (color picker, quick colors or a code like `#c70036`), corners, and for the guest screens the heading font, text font (Google Fonts) and text size. The fonts are downloaded when the app is built, so the booth needs no internet for them. Text on the main color turns black or white by itself, whichever is easier to read
- **Guests > Capture mode**: guests get one photo, a collage, or a frame. **One photo** is **Plain**, or a **Polaroid**: the whole 4x6 inch print is the card, with a handwritten **Caption** below the photo, in any of the fonts. The card is white until you pick another color, which is separate from the collage color. Without a caption it shows the title. Like an instant photo, it always shows an upright 3:4 part from the middle of the photo: about half of a landscape photo, and nearly all of a portrait one. The whole photo is saved too. A **Collage** is several photos taken one after another with one touch: 2 to 4 on **2 strips**, or 2 to 12 on a **Full 4x6** print. Choose the frame design (plain, rounded photos, inner line, film strip, or polaroid: white cards with a slight tilt), border around the print and gap between the photos (0 to 8 mm each), and a color or your own photo as the background
  - The result is one 4x6 inch print at 600 dpi. **2 strips** has the same strip twice; cut it down the middle
  - Write a **Title** and a **Subtitle**, each with its own font. An empty title is that of the event, in the theme's heading font. **Text below photos** puts both under the photos, **Title on top** puts the title above them and the subtitle below
  - **Text size (%)** makes the caption, or the title and subtitle, smaller or larger: 50 to 150. Double-tap the slider to go back to 100. Larger text makes the photos of a collage a little smaller, and it stops growing when it fills its place on the print
  - **Full 4x6** puts the photos in a grid. **Auto** suggests the number of columns that shows the most of each photo, for the number of photos and the camera's orientation. Pick 1 to 4 columns to override it; changing the number of photos goes back to Auto
  - More photos take longer: 12 photos with a 3 second countdown take well over 36 seconds per guest, and a retake repeats all of them
  - **Frame** takes a finished 4x6 inch design, portrait or landscape (JPEG, PNG or WebP), and puts the guests' photos in its boxes, up to 12. The boxes are the transparent areas; if there are none, large white areas enclosed by the design are made transparent. The number of photos is set to the number of boxes; if you lower it, the photos repeat, down the left column first. The event title is not added. **Auto** prints it portrait or landscape like the image; **Portrait** and **Landscape** override that, and the edges that do not fit are cut off. Choosing an image or an orientation also sets **Camera > Orientation** to match
  - For full-size strips choose 4x6 paper and borderless in the print window
- **Booth > Photos**: touch a photo or collage to see it large, print it on 4x6 inch paper or download it. A photo has the guest's filter; the untouched original stays in `data/photos/`

- **Booth > Logs**: what the camera service did, newest first: connections, photos, refused camera settings and errors. It keeps the last 200 lines and starts over when the service restarts. **Camera service** on the **Status** page shows whether the service answers; **Camera** shows whether it reaches the camera

**Gallery**, at the top of the staff screen or at `/gallery`, shows every photo by event. See [Gallery and sharing](#gallery-and-sharing).

The staff screen closes after a minute without a touch or a key, and unsaved changes are dropped. While you work, you stay signed in. Changes reach guests after **Save**. They are kept in the database.

## Gallery and sharing

Right-click or long-press a photo to **Download**, **Share** (where the computer has a share menu; Raspberry Pi OS has none), **Print** or show a **QR code** (only while online). The gallery closes after 3 minutes without a touch.

The rest needs the [customer gallery](#set-up-the-customer-gallery):

| Button | What it does |
|---|---|
| **Share event** | Makes a link for 1, 7 or 30 days, as a QR code and to copy. It is shown once. The event's guest photos and collages upload by themselves, new ones too. Test shots stay on the booth |
| **New link** | Replaces the link. The old one stops working |
| **Turn off** | Stops the link and removes the online copies |
| **Upload** | Uploads the photos you ticked, test shots included, to the event you choose. They stay online until **Remove from cloud** |
| **Remove from cloud** | Takes the ticked photos offline and keeps them out of the customer's gallery |
| **Move to event** | For photos taken before you switched events |
| **QR code** | Opens that one photo for 7 days, on any phone |

While the booth is online, each guest also gets a QR code on the thank-you screen, for 30 seconds. It opens the finished picture on a page of its own, on any phone, and stops working 24 hours after the page first showed it. A code that nobody opens stops after 7 days. **So every finished guest picture goes online, also when its event is not shared.** Only the guest's code opens it then. **Remove from cloud** takes it offline.

- The first browser that opens an event's link keeps it until it expires. Others are refused. Looking at the link or a message preview of it does not count, only pressing **Open gallery**
- Each photo shows **Uploaded**, **Waiting** or **Removing**. Without internet, photos wait and upload later. Guests never wait for it
- Only the filtered version of a guest's photo goes online by itself, also for each photo of a collage. A photo without one (**No filtered copy** in the staff screen) stays on the booth, unless staff press **Upload** or **QR code** for it
- **If you forget to switch events, new photos go to the previous one, and its customer sees them while it is shared.** The gallery shows at the top where new photos go. Use **Move to event** to correct it
- A photo's address keeps working for up to 6 hours after you remove a link, but only for someone who already had the gallery open, and only while the photo is online

### Set up the customer gallery

The records are in Neon and the photo files in a private Vercel Blob store. The booth reaches both only through the gallery, with one key.

1. **Vercel.** Import this repository and set **Root Directory** to `apps/gallery`
2. **Storage.** In the project's **Storage** tab, connect a Neon database and a Blob store with **private** access. Vercel adds their settings, and each deployment creates the missing tables
3. **Keys.** Make two different keys with `openssl rand -hex 32`. Add them for Production under Environment Variables as `BOOTH_KEY` and `CRON_SECRET`, then deploy
4. **Booth.** Put `GALLERY_URL` (the Vercel address) and the same `BOOTH_KEY` in `.env`, then restart the booth. The gallery then says **Online**

- Vercel's free Hobby plan is for personal, non-commercial use. Paid events need Pro
- After a guest changes a filter, the online photo can show the old version for up to a minute
- Preview deployments use the same database and Blob store, unless you connect others to them
- Every day at 9:00 UTC, Vercel deletes the online copies that no link shows, except those uploaded by hand. Originals stay on the booth
- If the booth is lost or stolen, change `BOOTH_KEY` on Vercel and deploy again. The database password and the Blob token are never on the booth

## Photos

| Where | What |
|---|---|
| `data/photos/` | The untouched full-size original of every photo, as a backup, and every collage |
| Database | A compressed copy of every photo (up to 3600x2400, made with ffmpeg) with the guest's filter; time, type and filter; camera, countdown and collage settings, custom filters, the events with their images, and the theme |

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
pnpm dev        # all apps, simulated camera, PIN 1234; needs .env and Docker
pnpm dev:mac    # both apps, with the X-T3 on a Mac
pnpm dev:web    # the web app only
pnpm dev:camera # the camera service only, simulated camera; pnpm camera:mac for the X-T3
pnpm lint     # Biome, the app's own rules and formatting; pnpm --filter web format fixes what it can
pnpm test     # all tests, including the browser tests; needs Docker
pnpm coverage # code coverage of the unit tests; open apps/web/coverage/index.html and apps/camera/coverage/index.html
pnpm smoke    # the Docker setup; needs port 3000 free
```

The customer gallery runs on port 3001 in development and needs its own `.env`, see `apps/gallery/.env.example`.

The web app keeps each feature in `apps/web/features/<feature-name>/` and shared code in `components/`, `hooks/`, `lib/` and `stores/`. State that several components use is in Zustand stores. The rules are in [the feature-structure skill](.claude/skills/feature-structure/SKILL.md), and `pnpm lint` checks them. `apps/gallery` follows the same rules.

The browser tests need Chromium once: `pnpm --filter web exec playwright install chromium`.
