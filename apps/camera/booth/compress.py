"""Makes the small copy of a photo that goes into the database, with ffmpeg."""

import shutil
import subprocess

MAX_EDGE = 3600  # 3600x2400: a 4x6 inch print at 600 dots per inch
QUALITY = 3  # ffmpeg's JPEG scale: 2 is best, 31 worst


class CompressError(Exception):
    pass


def require_ffmpeg() -> None:
    if not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg is not installed. On a Mac: brew install ffmpeg")


def compress_jpeg(data: bytes) -> bytes:
    size = f"scale='min({MAX_EDGE},iw)':'min({MAX_EDGE},ih)':force_original_aspect_ratio=decrease:flags=lanczos"
    command = ["ffmpeg", "-v", "error", "-f", "jpeg_pipe", "-i", "pipe:0", "-frames:v", "1"]
    command += ["-vf", size, "-pix_fmt", "yuvj420p", "-q:v", str(QUALITY), "-f", "mjpeg", "pipe:1"]
    try:
        result = subprocess.run(command, check=False, input=data, capture_output=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise CompressError(str(error)) from error
    if result.returncode or not result.stdout:
        raise CompressError(result.stderr.decode(errors="replace")[-300:])
    return result.stdout
