# Set up the booth on a Raspberry Pi

The web app, camera service and database run in Docker. Chromium runs outside Docker and shows the booth full screen. When you are done, the booth starts by itself each time the Pi gets power.

> Not yet tried on a real Pi. Do [Test before an event](#8-test-before-an-event) before you rely on it.

## What you need

- Raspberry Pi 5 with 8 GB, a fan and its 5V/5A power supply. With a weaker supply the Pi gives its USB devices only 600 mA
- **64-bit** Raspberry Pi OS **with desktop** (Trixie), on a card of 64 GB or more
- A touchscreen with its own power supply
- The Fujifilm X-T3, plugged **straight into the Pi**, not through a USB hub
- Internet during the setup. At events it is only needed for sharing photos

## 1. Prepare the Pi

```bash
sudo apt update && sudo apt full-upgrade -y
sudo raspi-config
```

In `raspi-config`:

- **System Options**: boot to the desktop, and turn on automatic login to the desktop
- **Display Options > Screen Blanking**: No

Restart, then check that this prints `aarch64`:

```bash
uname -m
```

## 2. Install Docker

```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
sudo reboot
```

This is Docker's quick install script. To install step by step instead, follow [Docker's guide for Debian](https://docs.docker.com/engine/install/debian/), which is the one for 64-bit Raspberry Pi OS.

After the restart, `docker run --rm hello-world` should work without `sudo`.

## 3. Give the booth the camera

Allow the camera service to use Fujifilm cameras (USB vendor `04cb`):

```bash
echo 'SUBSYSTEM=="usb", ATTR{idVendor}=="04cb", MODE="0660", GROUP="plugdev"' | sudo tee /etc/udev/rules.d/99-fuji.rules
sudo udevadm control --reload
```

Stop the desktop from opening the camera first, because only one program can use it:

```bash
systemctl --user mask --now gvfs-gphoto2-volume-monitor.service
```

Set up the camera as in the README's [camera setup](../README.md#start-with-the-x-t3-on-a-mac), with **USB Tether Shooting Auto**. Then plug it in, turn it on and check it:

```bash
lsusb | grep 04cb              # shows the camera
ls -l /dev/bus/usb/*/* | grep plugdev   # at least one line
getent group plugdev           # the number must be 46, as in compose.pi.yaml
```

## 4. Get the app

```bash
git clone https://github.com/aevi1103/photobooth-v2.git
cd photobooth-v2
cp .env.example .env
chmod 600 .env
mkdir -p data && sudo chown 1000:1000 data
nano .env
```

If the repository is private, GitHub asks you to sign in with a token.

In `.env`, set:

| Setting | Value |
|---|---|
| `STAFF_PIN` | The first staff PIN, 4 to 12 digits. The booth asks for a new one at the first sign-in |
| `POSTGRES_PASSWORD` | The output of `openssl rand -hex 16`. Choose it now: changing it here later does not change the database |
| `GALLERY_URL`, `BOOTH_KEY` | Only for online sharing, see [Set up the customer gallery](../README.md#set-up-the-customer-gallery) |

Add this line too. It makes every `docker compose` command in this folder use the real camera:

```bash
COMPOSE_FILE=compose.yaml:compose.pi.yaml
```

## 5. Start it

```bash
docker compose up --build --detach --wait
curl -s http://localhost:3000/api/health
```

The first build downloads a lot and takes a while. The second command should print:

```json
{"ready":true,"simulated":false}
```

- `"ready":false`: the camera is not connected, or less than 2 GB is free. See [Problems](#problems)
- `"simulated":true`: the `COMPOSE_FILE` line is missing from `.env`

To add the custom filters saved in `scripts/filters.json`, run this while the booth is running. It also sets which filters are on and the default one:

```bash
scripts/install-filters.sh
```

## 6. Open the booth full screen at startup

Run this once. It waits for the booth, then opens it in Chromium:

```bash
mkdir -p ~/.config/labwc
cat >> ~/.config/labwc/autostart <<'EOF'
(until curl -fs http://localhost:3000/api/health; do sleep 2; done; chromium --kiosk --noerrdialogs --no-first-run --password-store=basic http://localhost:3000) &
EOF
sudo reboot
```

The booth should open by itself. To leave full screen, connect a keyboard and press Alt+F4.

The address must be `localhost` on the Pi itself. The booth refuses other computers on purpose.

## 7. Keep the clock right

Photos are saved with the Pi's time. Without internet, a Pi 5 loses the time when its power is cut, unless a **rechargeable** RTC battery is on its BAT connector. Without that battery, connect to the internet for a minute after each start, before the first photo.

## 8. Test before an event

1. Open the staff screen (hold the top right corner for 3 seconds) and take a **Test shot**. The flash fires and the photo looks right
2. Unplug the camera and plug it back in. The booth reconnects within about 10 seconds
3. Take 20 flash photos with everything connected, then run `vcgencmd get_throttled`. It must print `throttled=0x0`; anything else means too little power or too much heat
4. Take a photo, wait 10 seconds, then unplug the Pi. When it has power again, the booth opens by itself and the photo is still in the gallery
5. Let it run for a few hours with a photo every few minutes

## Everyday use

Run these in the `photobooth-v2` folder. For a terminal while the booth is on the screen, turn on SSH in `raspi-config` under **Interface Options**.

| To | Run |
|---|---|
| See if everything runs | `docker compose ps` |
| Read the camera log | `docker compose logs --tail 50 camera` |
| Restart the booth | `docker compose restart` |
| Apply a change in `.env` | `docker compose up --detach` |
| Turn the Pi off | `sudo poweroff`, and wait for the green light to stop |

**Update**, never just before an event:

```bash
git pull
docker compose up --build --detach --wait
docker image prune --force    # removes the old version, which takes up space
```

**Back up** after each event, then copy both to another computer. `data/` has the full-size photos, the database has the rest:

```bash
docker compose exec -T db pg_dump -U booth booth > booth-backup.sql
```

**`docker compose down -v` deletes the database**, with your events, settings and filters. To stop the booth, use `docker compose stop`.

## Problems

| Problem | Try |
|---|---|
| The booth asks for the host, or the camera is offline | Check that the camera is on, in **USB Tether Shooting Auto**, and plugged straight into the Pi. Repeat the checks in [step 3](#3-give-the-booth-the-camera) and read the camera log |
| Log says `Could not claim the USB device` | Another program has the camera. Repeat the `systemctl` command in step 3 and restart the Pi |
| No line with `plugdev` in step 3 | Unplug the camera and plug it back in: the rule applies when it connects |
| Log says `Permission denied` for `/data` | `sudo chown -R 1000:1000 data` |
| Black screen or no booth after startup | `docker compose ps`. All three must be `healthy`; if not, read `docker compose logs --tail 50` |
| Booth stops taking photos | `df -h .` Below 2 GB free it stops. Copy photos to another computer, then make space |
