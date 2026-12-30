# Gallery, events and customer sharing

## Context

The staff screen shows only the 12 newest photos, the booth answers only on its own computer, and photos don't record which event they belong to. You want:

1. A staff gallery on the booth with every photo, using React Bits Masonry, and a right-click (or long-press) menu to download, share and print
2. Photos grouped by **event**. Sharing an event copies its photos to Supabase, and new photos of that event upload by themselves
3. Staff can also pick photos and upload them by hand
4. The gallery shows whether the booth is online and which photos are in the cloud
5. A separate customer web app with the gallery, opened with a one-time link that expires

The booth runs on a Raspberry Pi. Taking photos must never depend on the internet.

**Your decisions**
- The booth gallery is staff only, with the PIN
- Events are kept in the database and managed in settings: add as many as you like ahead of time, then pick one when uploading from the gallery
- Sharing goes by event ID, not dates. Two events on one day stay apart, and one that runs past midnight stays whole
- The first device that opens a customer link keeps it until it expires
- Share offers the system share sheet where the computer has one, and a QR code while the booth is online
- New Supabase project; customer app in Next.js and shadcn/ui, hosted by you on Vercel

## Approach

| Approach | Trade-off | Result |
|---|---|---|
| Copy shared photos to Supabase; separate customer app on Vercel | Works while the booth is off; no booth or staff code goes online; needs a small shared package | **Chosen** |
| Tunnel from the internet to the Pi | Nothing stored online, but links die when the Pi is off | Rejected |
| Customer page inside the booth's web app | Less setup, but publishes the booth and staff code | Rejected |

Only photos of a shared event, or picked by staff, are uploaded.

## Stage 1: events in the database and settings

```
Event tab                                             [Add event]
Name          Date      Photos   Shared
Ana & Ben     Dec 29    120      until Jan 5   (current)      [Edit]
Cruz Wedding  Jan 10    0        -             [Use this event] [Edit] [Delete]
```

**Event tab** (`features/event/`, reusing the table and dialog pattern of the Filters tab)
- **Add event** and **Edit** open a dialog with name (required), date, details and start screen image. They save at once, so you can prepare several events ahead
- **Use this event** makes it the current one: guests see its text and image, and new photos belong to it
- **Delete** only for an event without photos that is not current, after a confirmation. Otherwise it is disabled with the reason

**Camera service**
- `db.py`: new `events` table (id, name, date, details, image, created) and a nullable `photos.event_id`, both added safely to the existing database
- `settings.py`: settings store only the current event's id. `GET /settings` still returns `event` with title, details and image, read from the table, so the guest screens don't change. The event you have now is moved into the table on first start. The clean-up of unused pictures keeps the images of all events
- `store.py`: `begin` and `save_collage` stamp the current event on each photo. Switching events later doesn't touch photos already taken
- `GET/POST /events`, `PUT/DELETE /events/{id}`, `PUT /events/{id}/current`, and `PUT /photos/event` to move photos
- With no current event, photos are still taken and go under **No event**
- The 170 photos taken so far go under **No event**; staff can move them

## Stage 2: gallery on the booth (no internet needed)

**Camera service**: `GET /photos` works without a limit and can filter by event

**Shared package** `packages/photos`, used by both web apps so the gallery is written once
- `masonry.tsx`: React Bits TS + Tailwind source with three changes: `loading="lazy"` on images (otherwise every thumbnail loads at once), its lightbox and `@hugeicons` removed, `forEach` replaced to pass lint
- `context-menu.tsx`: from shadcn (`base-maia`); `@base-ui/react` is already installed
- `photo-gallery.tsx`, `photo-menu.tsx` (**Download**, **Share** if `navigator.canShare` accepts files, **Print**) and `print-frame.tsx`. One menu around the grid finds the photo by the tile's `data-id`
- Moved from `apps/web`: `photo-dialog.tsx`, `print-page.ts`, `button` and `dialog`, with their imports updated. Photo addresses are props, because the two apps load photos from different places
- Setup: `transpilePackages`, a Tailwind `@source` line, lint rules extended, `packages/` copied in `apps/web/Dockerfile`

**Booth web app**
- `app/gallery/page.tsx`, `app/api/staff/gallery/route.ts` (`staffOnly`), and a **Gallery** button in `staff-header.tsx`
- `features/staff/components/staff-gallery.tsx` and `hooks/use-gallery.ts`: refresh every 10 seconds, `PinPad` on a 401, back to the booth after a minute idle

## Stage 3: sharing and uploads

```
Gallery        Online · 118 of 120 shared photos uploaded          [Back]
Event [Ana & Ben · Dec 29 (current) v]   Shared until Jan 5 · opened  [Turn off]
3 selected  [Select all] [Clear]   [Upload] [Move to event] [Remove from cloud]
+-------+ +-------+ +-------+
| [x] ☁ | | [x] ↑ | | [ ]   |     ☁ Uploaded   ↑ Waiting   none: Not shared
+-------+ +-------+ +-------+
```

**In the gallery** (new `features/sharing/`; `lint/app-structure.js` lets `staff` import it)
- **Event** list: All photos, each event, No event. Opens on the current event
- **Share event**: choose 1, 7 or 30 days. It creates the link, starts uploading, and shows a QR code and **Copy link**. It includes guest photos and collages, not test shots or recovered photos. The link works at once and fills up as photos arrive
- While an event is shared, its new photos upload automatically. Those taken offline follow once the internet returns
- **Upload** (by hand): tick any photos, test shots included, press **Upload** and pick the event from the list in settings. It starts on the photos' own event. Picking another event moves the photos there. If the event is shared, they are added to its customer gallery; if not, they are stored online but visible to no customer until you share it. Uploaded photos are skipped, and an interrupted upload continues by itself
- **Remove from cloud**: takes ticked photos out of the customer gallery and keeps them out. The original stays on the booth
- **Move to event**: the same event list without uploading, for photos taken before staff switched events. A moved photo leaves the old event's customer gallery
- **Status**: Online or Offline, how many shared photos are uploaded, and a labelled icon per photo. Offline shows the last known state, and new photos as Waiting
- Sharing and turning off need the internet; offline, those buttons are disabled with the reason. Upload can be pressed offline and waits
- **QR code** in the photo menu, only while online: opens that one photo for 7 days on any phone, since several guests may scan it. Codes are drawn on the booth with `qrcode.react`

**Camera service**: new `booth/sharing.py`
- A background thread, separate from capture: every 10 seconds it compares what should be online with what is, and uploads or removes the difference, including photos whose filter changed. Files go up before their record
- `GET /sharing`, `POST`/`DELETE /links`, `POST`/`DELETE /uploads`
- The last known state and waiting uploads are kept in `data/sharing.json` with the existing `write_durably`, so they survive a restart without internet
- A link's token is 32 random bytes and only its hash is stored, so a lost link is replaced, not looked up
- Without the Supabase settings, sharing is off and the rest works as now. `httpx` becomes a runtime dependency

**Supabase** (new free project `photobooth-gallery`, `us-west-2`; the paused `photo-booth` and `genstar` are not touched)
- Tables: `events` (id, name), `links` (token hash, event id or single photo id, one-time flag, device hash, expiry), `photos` (id, event id, time, kind, filter, size, in the event's gallery or not, uploaded by hand)
- Private `photos` bucket: `<id>.jpg` and `<id>-small.jpg`
- RLS on without policies, access for `service_role` only. Browsers get short-lived signed photo addresses, nothing else

## Stage 4: customer app `apps/gallery`

- **Next.js and shadcn/ui**: same versions, `base-maia` preset, Tailwind setup and lint rules as the booth app, with its own `components.json`
- `/`: says to open the link you were sent
- `/g/[token]`: the event name and **Open gallery**. The first press claims the link in one database update and sets a secure, HTTP-only cookie. Message previews don't press the button, so they can't use up the link
- Then the shared gallery and menu, without the QR item. `PhotoDialog` is made to fit a phone
- Clear messages for expired, turned off, and already opened on another device
- Hidden from search engines, no referrer sent. Server code uses a pinned `@supabase/supabase-js`
- Daily job in `vercel.json`, protected by `CRON_SECRET`: deletes expired links and online photos that no live link covers, except those uploaded by hand. The daily activity should also stop the free Supabase project from pausing. Originals on the booth are never deleted

**Settings**: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `GALLERY_URL` in the booth's `.env.example` (optional) and `compose.yaml`; the first two and `CRON_SECRET` in `apps/gallery/.env.example`.

Also: save this design in `docs/superpowers/specs/2026-12-29-gallery-sharing-design.md` and update `README.md`.

## What I need from you

1. Paste the Supabase **secret key** (Project Settings > API Keys) into `.env` and Vercel yourself, not into this chat. I create the project and tables
2. Host the app: import the repository in Vercel, set Root Directory to `apps/gallery`, add its three settings, deploy, then put its address in the booth's `.env` as `GALLERY_URL`. The steps go in the README; I don't deploy anything
3. Vercel **Pro before paid events**: Hobby is for personal, non-commercial use

## Limits to know

- Staff must press **Use this event** before each event. If they forget, photos go under the previous event, and if that one is still shared, **its customer sees them** until they are moved. The gallery and staff screen always show the current event's name to make this visible
- Supabase free: 1 GB of storage and about 5 GB of downloads a month. Stored copies average about 0.6 MB now, but real X-T3 photos are probably larger. Photos uploaded by hand use this space until removed
- The Pi holds the Supabase secret key. If the Pi is lost, revoke it; it only reaches this project
- Your uncommitted changes touch some of the same files. I build on top of them and commit nothing unless you ask

## Verification

Tests are written first for each part.

- **Camera (pytest)**: an old database upgrades and keeps its photos; the present event moves into the table; photos keep their event after a switch; an event with photos can't be deleted; earlier events keep their image; only the shared event uploads; offline photos upload later; hand uploads, removal and moving; state after an offline restart; capture works while uploads fail
- **Web (Vitest)**: menu opens for the right photo and not between photos; Share and QR shown only when possible; staff routes need the PIN; link claim for first device, second device and expired; the daily job keeps what it must
- **Browser (Playwright)**: add two events in settings, use one, take a photo, find it under that event; upload picked photos to the other event; right-click download and print; long-press on touch; share, upload by hand, move, Online and Offline
- **Supabase**: security advisors clean; the publishable key reads neither tables nor bucket
- **End to end** (locally, then after you deploy): share an event, take a photo and see it arrive; open the link on a phone, reload, try a second browser (refused), turn it off (refused); unplug the internet and check that photos are still taken
- `pnpm lint`, `pnpm test`, `pnpm smoke`
- Still to do on the Pi itself: scrolling speed with several hundred photos, and long-press on your touchscreen

## Changes while building

- **Stop using** was added to the Event tab: without it there was no way back to no event
- A guest photo without a filter waits 2 minutes before it uploads, because the guest may still be choosing
- The booth never removes online photos that it does not know, so two booths can share one Supabase project
- An event has one working link. A new link replaces the old one
- The clean-up keeps expired links for 30 days, so that they say "expired"
- The gallery closes after 3 minutes instead of 1
- Sharing code is in `features/gallery/`, not in a separate `features/sharing/`
