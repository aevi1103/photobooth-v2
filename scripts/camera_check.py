"""Hardware check: fire a tethered camera N times and verify every downloaded JPEG.

Only files that were downloaded and verified are deleted from the camera.
"""
import argparse
import hashlib
import io
import sys
import time
from pathlib import Path

import gphoto2 as gp
from PIL import Image

SETTINGS = ["imageformat", "imagesize", "capturemode", "shutterspeed", "f-number", "iso", "focusmode", "expprogram"]


def connect(timeout=10):
    """Retry only the connection; ptpcamerad may still hold the USB port."""
    end = time.monotonic() + timeout
    while True:
        camera = gp.Camera()
        try:
            camera.init()
            return camera
        except gp.GPhoto2Error as error:
            if time.monotonic() > end:
                sys.exit(f"FAIL: could not connect: {error}")
            time.sleep(0.3)


def apply_settings(camera, wanted):
    """While tethered the camera ignores its own dials, so exposure has to be set from here."""
    for name, value in wanted.items():
        try:
            widget = camera.get_single_config(name)
            widget.set_value(value)
            camera.set_single_config(name, widget)
        except gp.GPhoto2Error as error:
            print(f"could not set {name}={value}: {error}")
    time.sleep(3)  # libgphoto2 caches property values for about 2 seconds
    wrong = {n: v for n, v in wanted.items() if camera.get_single_config(n).get_value() != v}
    if wrong:
        camera.exit()
        sys.exit(f"FAIL: camera did not accept {wrong}; no photo taken")


def put(camera, name, value):
    widget = camera.get_single_config(name)
    widget.set_value(value)
    camera.set_single_config(name, widget)


def when_ready(action, timeout=10):
    """Wait out "camera busy". Only for actions that never fire the shutter."""
    end = time.monotonic() + timeout
    while True:
        try:
            return action()
        except gp.GPhoto2Error as error:
            if error.code != gp.GP_ERROR_CAMERA_BUSY or time.monotonic() > end:
                raise
            time.sleep(0.3)


def read_evidence(camera):
    files = []
    for folder in ("/store_10000001", "/store_10000002"):
        listing = camera.folder_list_files(folder)
        files += [f"{folder}/{listing.get_name(i)}" for i in range(listing.count())]
    return camera.get_single_config("shuttercounter").get_value(), files


def fire(camera):
    """Capture, working around the X-T3 sending an empty AF status reply as focusing ends.

    libgphoto2 then fails with the shutter half-pressed and nothing taken. Release it and
    try again, but only when the camera itself shows that no photo was taken.
    """
    before = when_ready(lambda: read_evidence(camera))
    for attempt in range(1, 5):
        try:
            return camera.capture(gp.GP_CAPTURE_IMAGE), attempt
        except gp.GPhoto2Error as error:
            print(f"    attempt {attempt}: {error}", flush=True)
            try:
                when_ready(lambda: put(camera, "d208", "4"))  # 4 = release the shutter button
                when_ready(lambda: put(camera, "opcode", "0x100e,0x0,0x0"))
            except gp.GPhoto2Error as release_error:
                # Expected when autofocus found no lock: libgphoto2 has already released it.
                print(f"    release: {release_error}", flush=True)
            time.sleep(2.5)  # let libgphoto2's 2 second property cache expire
            after = when_ready(lambda: read_evidence(camera))
            if after != before or attempt == 4:
                raise ValueError(f"{error}; before={before} after={after} attempts={attempt}") from error


def wait_for_replug(camera):
    print("UNPLUG the USB cable now", flush=True)
    while True:
        try:
            camera.get_storageinfo()
            time.sleep(0.5)
        except gp.GPhoto2Error as error:
            if error.code == gp.GP_ERROR_CAMERA_BUSY:
                continue
            print(f"connection lost: {error}. PLUG IT BACK IN", flush=True)
            break
    try:
        camera.exit()
    except gp.GPhoto2Error:
        pass
    start = time.monotonic()
    camera = connect(timeout=180)
    print(f"reconnected after {time.monotonic() - start:.1f}s", flush=True)
    return camera


def shoot(camera, out, index, seen):
    start = time.monotonic()
    path, attempts = fire(camera)
    fired = time.monotonic()
    file = camera.file_get(path.folder, path.name, gp.GP_FILE_TYPE_NORMAL)  # must outlive the copy below
    data = bytes(memoryview(file.get_data_and_size()))
    done = time.monotonic()
    target = out / f"{index:03}_{path.name}"
    target.write_bytes(data)
    image = Image.open(io.BytesIO(data))
    image.load()
    if image.format != "JPEG":
        raise ValueError(f"not a JPEG: {image.format}")
    flash = bool((image.getexif().get_ifd(0x8769).get(0x9209) or 0) & 1)
    digest = hashlib.sha256(data).hexdigest()
    duplicate = digest in seen
    seen.add(digest)
    camera.file_delete(path.folder, path.name)
    # Judge the flash by mean brightness: EXIF said yes for weak flashes and no for manual ones.
    mean = sum(image.convert("L").resize((64, 43)).tobytes()) / (64 * 43)
    print(f"{index:3} ok {path.name} {image.width}x{image.height} {len(data) / 1e6:.1f}MB "
          f"shutter {fired - start:.2f}s download {done - fired:.2f}s flash={'yes' if flash else 'NO'} "
          f"brightness={mean:.0f} attempts={attempts}{' DUPLICATE' if duplicate else ''}", flush=True)
    return flash, duplicate, done - start


def main():
    args = argparse.ArgumentParser()
    args.add_argument("--shots", type=int, default=0, help="0 only prints the settings")
    args.add_argument("--interval", type=float, default=5)
    args.add_argument("--replug-after", type=int, default=0, metavar="N", help="after shot N, wait for USB to be unplugged and reconnected")
    args.add_argument("--set", action="append", default=[], metavar="NAME=VALUE")
    args.add_argument("--out", type=Path, required=True)
    args = args.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    camera = connect()
    if args.set:
        apply_settings(camera, dict(item.split("=", 1) for item in args.set))
    for name in SETTINGS:
        try:
            print(f"{name}: {camera.get_single_config(name).get_value()}")
        except gp.GPhoto2Error as error:
            print(f"{name}: unreadable ({error})")
    ok = flashes = duplicates = 0
    times, seen = [], set()
    for index in range(1, args.shots + 1):
        start = time.monotonic()
        try:
            flash, duplicate, seconds = shoot(camera, args.out, index, seen)
            ok, flashes, duplicates = ok + 1, flashes + flash, duplicates + duplicate
            times.append(seconds)
        except (gp.GPhoto2Error, OSError, ValueError) as error:
            print(f"{index:3} MISS {error}", flush=True)
        if index == args.replug_after:
            camera = wait_for_replug(camera)
            for name in SETTINGS:
                print(f"  {name}: {when_ready(lambda: camera.get_single_config(name)).get_value()}", flush=True)
        elif index < args.shots:
            # At least 2.5s, so the next shot's "before" counter is not libgphoto2's cached one.
            time.sleep(max(2.5, args.interval - (time.monotonic() - start)))
    try:
        camera.exit()
    except gp.GPhoto2Error as error:  # seen on every X-T3 disconnect after a capture; photos are already saved
        print(f"note: disconnect reported {error}")
    if args.shots:
        average = f", avg {sum(times) / len(times):.2f}s, max {max(times):.2f}s" if times else ""
        print(f"{ok}/{args.shots} ok, {duplicates} duplicates, flash {flashes}/{args.shots}{average}")
        sys.exit(0 if ok == args.shots and not duplicates else 1)


if __name__ == "__main__":
    main()
