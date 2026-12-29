# Photo booth v2: software design

## Context
The current app (`/Users/aevi/repo/photo-booth`) saves frames from the Cam Link video, so photos look soft and the flash never fires. This new app fires the Fujifilm X-T3 over USB, keeps the real full-size JPEG, and lets guests add a filter.

It is for **paid events where guests use the booth without staff beside it**. Guests should leave with a print and a QR link.

Success: a stranger can walk up, take a flash photo, choose a filter and finish without help, all through an event, with no lost photos.

## What you decided
- New software project in `/Users/aevi/repo/3d-prints/photobooth-v2`; the old app and the printed case are out of scope
- Turborepo with two apps, both running in Docker
- Web app: Next.js, TypeScript, shadcn/ui, Tailwind; filters are applied here
- Camera service: Python
- Test on this Mac first, Raspberry Pi 5 later; the booth runs on the Pi at events
- First version is core only; then print and QR
- Cam Link for the live preview, USB for the photo

## Event hardware
- **Pi:** CanaKit Raspberry Pi 5 Starter Kit PRO: 8 GB RAM, 128 GB microSD, fan, case, 45W supply (from the store listing)
- **Guest screen:** your portable touchscreen monitor
- **Camera:** X-T3 with a flash, plus the Cam Link

```
Pi micro-HDMI ──> touchscreen HDMI      Pi USB <── touchscreen (touch)
Pi USB 3      <── Cam Link <── X-T3 HDMI
Pi USB        <─> X-T3 USB-C            flash on the X-T3
```

- **Give the touchscreen its own power supply.** [The Pi 5 shares 1.6A across all USB devices](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html), and only with a supply it recognises as 5V/5A; otherwise 0.6A. Check on the Pi that the kit's supply gets the full limit
- The Pi's USB-C port is for power, so video goes through micro-HDMI even if the monitor also accepts USB-C
- Cam Link, camera and touch use three of the four USB ports. The fourth is free for the printer
- Run the X-T3 on external power or fresh batteries for long events

## Must not happen
- A photo is lost after the shutter fires
- A video frame is saved as if it were the real photo
- The flash fires again without a guest pressing the button
- A guest gets stuck on a screen, or sees the previous guest's photo
- Taking photos depends on venue internet

## Approaches considered
| Approach | Trade-off | Result |
|---|---|---|
| Booth on the Pi, Cam Link preview, USB photo | Smooth preview, separate from capture; two cables | **Chosen** |
| Booth on the Pi, USB for both | One cable; choppier preview that stops for each shot | Backup |
| Web app hosted online | Stops when venue internet fails | Rejected |
| Expo app | Custom native camera code, no quality gain | Rejected |

## Stages
| Stage | Result | Move on when |
|---|---|---|
| 0. Camera test | X-T3 proven over USB, no app code | All stage 0 checks pass |
| 1. Core | Capture, filters, saving, recovery, staff screen | Works on Mac, then Pi |
| 2. Print | 4x6 on the SELPHY without a print dialog | Gets its own short design |
| 3. QR | Upload queue and online gallery | Gets its own short design |

The detailed build plan after this covers **stages 0 and 1 only**.

## Stage 0: camera test
gphoto2 is already installed on this Mac. Camera: USB Tether Shooting Auto, mechanical shutter, manual exposure, 1/125s, JPEG Fine, flash on manual power.

1. The Mac detects the camera. If macOS `ptpcamerad` holds it, stop that process for the test, with your OK; macOS restarts it by itself
2. One shot: flash seen firing, full-size JPEG downloaded
3. Five timed shots, then 50 spaced for flash recharge: none missed or duplicated
4. Unplug and reconnect USB: capture works again
5. Cam Link preview stays live during USB capture

If 1-4 fail with gphoto2, stop and ask you. The fallback is Fujifilm's SDK, which Fujifilm says voids the camera's limited warranty for individuals. If only 5 fails, test USB preview.

## Stage 1: guest flow
```
START ──> 3-2-1 ──> flash + photo ──> PICK A FILTER ──> DONE ──> START
 live      live          │             big photo          5 s
 preview   preview       │             [filter buttons]
                         │             [Retake] [Done]
                         └─ failed ──> "Let's try that again" [Try again]
                                         └─ fails again ──> "Please get the host"
```
- Preview is mirrored like a mirror; saved photos are not
- Landscape 3:2, which matches both the camera and a 4x6 print
- One retake per session; every original is kept
- After 45 seconds without a touch, the filter screen saves the current choice and returns to Start
- The host screen clears itself once the camera is healthy again
- If only the preview fails, guests can still take a photo and staff see a warning
- Large touch targets, readable contrast, short text
- Laid out for a landscape touchscreen, 1920x1080 assumed, and still usable at 1280x800. No keyboard or mouse needed anywhere, including the PIN

## Stage 1: staff screen
Opened by holding a screen corner for 3 seconds, then a PIN. The PIN is set in configuration, checked on the server, and limited after repeated wrong tries. Shows camera state, preview state, free storage, photo count, recent photos and last error, with **Test shot** and **Reconnect camera** buttons.

## Stage 1: how it is built
```
apps/web/       Next.js app: guest screens, staff screen, filters
apps/camera/    Python service (FastAPI, python-gphoto2)
data/           photos and session records, outside the containers, git-ignored
compose.yaml           both apps, simulated camera
compose.mac-usb.yaml   web in Docker, camera service directly on the Mac
compose.pi.yaml        real camera through USB, starts on boot
```

**Camera library: libgphoto2 2.5.34 through `python-gphoto2` 2.6.4, not GPhoto 3.** Checked 2026-12-28:
- [GPhoto 3](https://www.gnomephoto.org/) is a separate photo app built on libgphoto2 2.5.34, not a replacement for it. The camera support comes from the same library
- Its announcement lists one change (a crash fix) and mentions no Fujifilm improvement or Python support. Its website calls it a pre-release; the announcement calls it stable
- The [official gphoto releases](https://github.com/gphoto/libgphoto2/releases) show 2.5.34 as the newest library, with no version 3
- `python-gphoto2` has ready-made builds for Apple-silicon Macs and 64-bit ARM Linux, so it suits both this Mac and the Pi
- Pin exact versions, and confirm at install that Python really uses libgphoto2 2.5.34, because its builds may carry their own copy
- Only the Python service touches this library, so changing it later doesn't affect the web app

**Docker and USB:** Docker Desktop on a Mac has no direct USB passthrough. Real-camera tests on the Mac run the same Python service outside Docker. On the Pi both run in Docker.

**Camera service**
- `GET /status`, `POST /capture`, `GET /photos/{id}`, `PUT /photos/{id}/filtered`, `POST /reconnect`
- Saves the original fully to disk before answering
- One capture at a time; each has a request id, so a repeated request returns the same photo and never fires twice
- If the shutter fired but the download failed, look for that file on the camera before offering another try
- Reconnects by itself, but never re-fires
- Below 2 GB free, refuses new photos and warns staff
- Clear message if the camera is set to RAW
- Simulated camera mode with switchable failures, clearly labelled on screen

**Web app**
- The browser talks only to Next.js, which passes camera requests on. The camera service is not published
- Everything listens on this device only and rejects requests from other websites
- Reuse `photo-booth/lib/filters.ts` unchanged, and the filter part of the shader in `photo-booth/lib/compositor.ts`
- Same shadcn preset and colors as the old app; add only the components used
- The filtered copy is rendered as large as the device's graphics allow, at least 3600x2400. The original always stays full size

**Pi 5:** 64-bit Raspberry Pi OS, Chromium full-screen outside Docker, USB device access without full privileged mode, desktop auto-opening of cameras turned off.

## Testing stage 1
- Service tests: capture, repeated request, busy, disconnect before and after the shutter, low storage, bad PIN, bad id, oversized file, request from another website
- Browser tests of the full guest flow, both failure paths, walk-away reset, and that a filter really changes the pixels
- Both Docker images start healthy; photos survive a restart
- Real X-T3 on the Mac: repeat the stage 0 checks through the app
- Pi 5: touch works on your monitor, no low-power warnings with everything connected and the flash firing, stage 0 checks repeated in Docker, power-cut restart, filter speed, then a multi-hour run

## Not in stages 0 and 1
Printing, QR, online gallery, payments, frames and strips, sign-in, email or SMS, face-triggered capture, X-T5 (open gphoto2 report that its downloads fail).

## To settle later
- Print: copies per session, and what happens when paper or ink runs out
- QR: gallery hosting, how long photos stay online, guest privacy, deletion

## Next, once approved
1. Start a Git repository in `photobooth-v2` and commit this document as `docs/superpowers/specs/2026-12-28-photobooth-v2-design.md`
2. Write the detailed build plan for stages 0 and 1 and show it to you. No app code before that
