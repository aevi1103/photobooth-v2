"""HTTP API. Only the web app may call it; browsers are refused."""

import io
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import FastAPI, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from PIL import Image
from pydantic import BaseModel, Field, ValidationError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import event_image, events
from .audit import SIGN_INS, AuditLog, changes, settings_changes
from .camera import SimulatedCamera
from .cloud import Cloud
from .compress import require_ffmpeg
from .db import Database
from .logs import RecentLogs
from .service import Booth, BoothError
from .settings import CHOICES, FILTER_ID, Settings
from .sharing import Sharing, SharingError
from .staff_pin import StaffPin
from .store import Photo, PhotoStore, upright

MAX_UPLOAD = 30_000_000
STATUS_CODES = {
    "busy": 409,
    "raw_mode": 409,
    "lost": 410,
    "not_fired": 502,
    "no_preview": 502,
    "download_failed": 502,
    "offline": 503,
    "storage_low": 507,
    "database": 503,
    "event_in_use": 409,
}


class CaptureRequest(BaseModel):
    id: UUID
    kind: Literal["guest", "staff"] = "guest"


class SimulateRequest(BaseModel):
    mode: Literal[SimulatedCamera.MODES]


class PinGuess(BaseModel):
    pin: Annotated[str, Field(max_length=100)]


class SignIn(BaseModel):
    result: Literal[tuple(SIGN_INS)]


class NewPin(BaseModel):
    pin: Annotated[str, Field(pattern="^[0-9]{4,12}$")]


class MoveRequest(BaseModel):
    ids: Annotated[list[UUID], Field(min_length=1, max_length=10_000)]
    event_id: UUID | None


class CloudRequest(BaseModel):
    ids: Annotated[list[UUID], Field(min_length=1, max_length=10_000)]
    cloud: Literal["upload", "leave-out"]


class ShareRequest(BaseModel):
    days: Annotated[int, Field(ge=1, le=90)]


def problem(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"code": code, "message": message}, status)


NOT_FOUND = "There is no such photo."
FilterId = Annotated[str, Query(pattern=FILTER_ID)]


async def read_limited(request: Request) -> bytes | None:
    """None if the body is larger than MAX_UPLOAD."""
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > MAX_UPLOAD:
            return None
    return bytes(data)


def create_app(booth: Booth) -> FastAPI:
    logs = RecentLogs()
    staff_pin = StaffPin(booth.store.db)
    audit = AuditLog(booth.store.db)

    def event_title(id: str | None) -> str:
        """For the audit log, so a title that cannot be read must not fail what staff did."""
        try:
            return events.get(booth.store.db, id)["title"] if id else "no event"
        except (events.NoSuchEvent, psycopg.Error):
            return str(id)

    @asynccontextmanager
    async def lifespan(_):
        logger = logging.getLogger("booth")
        logger.setLevel(logging.INFO)
        logger.addHandler(logs)
        booth.start()
        yield
        await run_in_threadpool(booth.stop)
        logger.removeHandler(logs)

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def refuse_browsers(request: Request, call_next):
        if "origin" in request.headers:
            return problem(403, "forbidden", "Browsers may not call the camera service.")
        return await call_next(request)

    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "camera", "host.docker.internal"]
    )

    @app.exception_handler(BoothError)
    def booth_error(_, error: BoothError):
        return problem(STATUS_CODES[error.code], error.code, str(error))

    @app.exception_handler(RequestValidationError)
    def invalid(_, error: RequestValidationError):
        return problem(422, "invalid", "The request is not valid.")

    @app.get("/status")
    def status() -> dict:
        return booth.status()

    @app.get("/logs")
    def recent_logs() -> dict:
        return {"started_at": logs.started_at, "entries": logs.newest_first()}

    @app.get("/preview")
    async def preview() -> StreamingResponse:
        """The live picture without an end: each JPEG after its length in 4 bytes. Length 0: none for a second."""

        async def frames():
            number = booth.live.number
            while True:
                number, frame = await run_in_threadpool(booth.live.next, number)
                yield len(frame or b"").to_bytes(4) + (frame or b"")

        return StreamingResponse(frames(), media_type="application/octet-stream")

    @app.post("/capture")
    def capture(request: CaptureRequest) -> Photo:
        return booth.capture(str(request.id), request.kind)

    @app.post("/reconnect")
    def reconnect() -> dict:
        booth.reconnect()
        return booth.status()

    @app.get("/settings")
    def settings() -> dict:
        return {"settings": booth.settings, "choices": CHOICES}

    @app.put("/settings")
    def update_settings(new: Settings) -> Settings:
        old = booth.settings
        saved = booth.update_settings(new)
        if details := settings_changes(old.model_dump(), saved.model_dump()):
            audit.record("Settings changed", details)
        return saved

    @app.post("/staff-pin/check")
    def check_pin(guess: PinGuess) -> dict:
        return staff_pin.check(guess.pin)

    @app.put("/staff-pin", status_code=204)
    def change_pin(new: NewPin) -> Response:
        staff_pin.change(new.pin)
        audit.record("Staff PIN changed")
        return Response(status_code=204)

    @app.get("/audit")
    def audit_entries() -> list[dict]:
        return audit.newest()

    @app.post("/audit/sign-ins", status_code=204)
    def record_sign_in(sign_in: SignIn) -> Response:
        audit.record(SIGN_INS[sign_in.result])
        return Response(status_code=204)

    @app.get("/photos")
    def photos(limit: Annotated[int | None, Query(ge=1)] = None, event: UUID | None = None) -> list[Photo]:
        if event is None:
            return booth.store.recent(limit)
        return [photo for photo in booth.store.recent() if photo.event_id == str(event)][:limit]

    @app.put("/photos/event", status_code=204)
    def move_photos(request: MoveRequest) -> Response:
        event = request.event_id and str(request.event_id)
        try:
            booth.move_photos([str(id) for id in request.ids], event)
        except KeyError:
            return problem(404, "not_found", "There is no such photo.")
        audit.record("Photos moved", [f"photos: {len(request.ids)}", f"to: {event_title(event)}"])
        return Response(status_code=204)

    @app.put("/photos/cloud", status_code=204)
    def choose_for_cloud(request: CloudRequest) -> Response:
        try:
            booth.choose_for_cloud([str(id) for id in request.ids], request.cloud)
        except KeyError:
            return problem(404, "not_found", "There is no such photo.")
        action = "Photos uploaded by hand" if request.cloud == "upload" else "Photos removed from the cloud"
        audit.record(action, [f"photos: {len(request.ids)}"])
        return Response(status_code=204)

    @app.exception_handler(SharingError)
    def sharing_error(_, error: SharingError):
        return problem(503, "sharing", str(error))

    @app.get("/sharing")
    def sharing() -> dict:
        return booth.sharing.status()

    @app.post("/events/{id}/share")
    def share_event(id: UUID, request: ShareRequest) -> dict:
        url = booth.sharing.share_event(str(id), request.days)
        audit.record("Event shared", [f"event: {event_title(str(id))}", f"days: {request.days}"])
        return {"url": url}

    @app.delete("/events/{id}/share", status_code=204)
    def stop_sharing(id: UUID) -> Response:
        booth.sharing.stop_sharing(str(id))
        audit.record("Event sharing turned off", [f"event: {event_title(str(id))}"])
        return Response(status_code=204)

    @app.post("/photos/{id}/share")
    def share_photo(id: UUID):
        try:
            url = booth.sharing.share_photo(str(id))
        except KeyError:
            return problem(404, "not_found", NOT_FOUND)
        audit.record("QR code made for a photo", [f"photo: {id}"])
        return {"url": url}

    @app.post("/photos/{id}/guest-link")
    def guest_link(id: UUID) -> dict:
        return {"url": booth.sharing.guest_link(str(id))}

    @app.exception_handler(events.NoSuchEvent)
    def no_such_event(_, error: events.NoSuchEvent):
        return problem(404, "not_found", "There is no such event.")

    @app.get("/events")
    def list_events() -> list[dict]:
        return booth.list_events()

    def one_event(id: str) -> dict:
        for event in booth.list_events():
            if event["id"] == id:
                return event
        raise events.NoSuchEvent

    @app.post("/events")
    def add_event(details: events.EventDetails) -> dict:
        event = one_event(events.add(booth.store.db, details))
        audit.record("Event added", [f"event: {event['title']}", f"date: {event['date']}"])
        return event

    @app.put("/events/{id}")
    def change_event(id: UUID, details: events.EventDetails) -> dict:
        old = events.get(booth.store.db, str(id))
        booth.change_event(str(id), details)
        event = one_event(str(id))
        if found := changes(old, {name: event[name] for name in old}):
            audit.record("Event changed", [f"event: {event['title']}", *found])
        return event

    @app.put("/events/{id}/current")
    def use_event(id: UUID) -> dict:
        booth.use_event(str(id))
        event = one_event(str(id))
        audit.record("Event in use", [f"event: {event['title']}"])
        return event

    @app.delete("/events/{id}/current")
    def stop_event(id: UUID) -> dict:
        booth.stop_event(str(id))
        event = one_event(str(id))
        audit.record("Event no longer in use", [f"event: {event['title']}"])
        return event

    @app.delete("/events/{id}", status_code=204)
    def delete_event(id: UUID) -> Response:
        title = event_title(str(id))
        booth.delete_event(str(id))
        audit.record("Event deleted", [f"event: {title}"])
        return Response(status_code=204)

    @app.exception_handler(psycopg.OperationalError)
    def database_error(_, error: psycopg.OperationalError):
        return problem(503, "database", "The database is not answering.")

    @app.get("/photos/{id}/thumbnail")
    def thumbnail(id: UUID):
        original = booth.store.original_path(str(id))
        if not original.exists():
            return problem(404, "not_found", NOT_FOUND)
        try:
            data = booth.store.image(str(id))
        except psycopg.OperationalError:
            data = None
        out = io.BytesIO()
        with Image.open(io.BytesIO(data) if data else original) as image:
            image.draft("RGB", (480, 480))  # decodes at reduced size, which is much faster
            photo = booth.store.get(str(id))
            if photo and not data:
                image = upright(image, photo.orientation)
            image.thumbnail((480, 480))
            image.convert("RGB").save(out, "JPEG", quality=80)
        return Response(out.getvalue(), media_type="image/jpeg")

    @app.get("/photos/{id}/original")
    def original(id: UUID):
        path = booth.store.original_path(str(id))
        if not path.exists():
            return problem(404, "not_found", NOT_FOUND)
        photo = booth.store.get(str(id))
        if photo and photo.orientation != "landscape":
            return Response(booth.store.original(str(id)), media_type="image/jpeg")
        return FileResponse(path, media_type="image/jpeg")

    @app.get("/photos/{id}/filtered")
    def filtered(id: UUID):
        photo = booth.store.get(str(id))
        data = booth.store.image(str(id)) if photo and photo.filter else None
        if not data:
            return problem(404, "not_found", NOT_FOUND)
        return Response(data, media_type="image/jpeg")

    @app.put("/photos/{id}/filtered")
    async def save_filtered(id: UUID, filter: FilterId, request: Request):
        data = await read_limited(request)
        if data is None:
            return problem(413, "too_large", "The photo is larger than 30 MB.")
        try:
            return await run_in_threadpool(booth.store.save_filtered, str(id), data, filter)
        except KeyError:
            return problem(404, "not_found", NOT_FOUND)
        except ValueError:
            return problem(415, "not_jpeg", "The file is not a complete JPEG.")

    @app.put("/collages/{id}")
    async def save_collage(id: UUID, filter: FilterId, request: Request):
        data = await read_limited(request)
        if data is None:
            return problem(413, "too_large", "The collage is larger than 30 MB.")
        try:
            return await run_in_threadpool(booth.store.save_collage, str(id), data, filter)
        except KeyError:
            return problem(409, "not_collage", "This id belongs to a photo.")
        except ValueError:
            return problem(415, "not_jpeg", "The file is not a complete JPEG.")

    @app.post("/event-images")
    async def add_event_image(request: Request, large: bool = False):
        data = await read_limited(request)
        if data is None:
            return problem(413, "too_large", "The image is larger than 30 MB.")
        longest = event_image.PRINT if large else event_image.SCREEN
        try:
            return {"id": await run_in_threadpool(event_image.add, booth.store.db, data, longest)}
        except ValueError:
            return problem(415, "not_image", "Use a JPEG, PNG or WebP image.")

    @app.get("/event-images/{id}")
    def get_event_image(id: UUID):
        data = event_image.get(booth.store.db, str(id))
        if not data:
            return problem(404, "not_found", "There is no such image.")
        return Response(data, media_type="image/webp")

    if booth.camera.simulated:

        @app.post("/simulate", status_code=204)
        def simulate(request: SimulateRequest) -> Response:
            booth.camera.mode = request.mode
            return Response(status_code=204)

    return app


def sharing_from_env(store: PhotoStore) -> Sharing:
    names = ("GALLERY_URL", "BOOTH_KEY")
    gallery_url, key = values = [os.environ.get(name, "").strip() for name in names]
    if all(values):
        return Sharing(store, Cloud(gallery_url, key), gallery_url)
    if any(values):
        logging.getLogger(__name__).warning("sharing is off: %s must both be set", " and ".join(names))
    return Sharing(store)


def from_env() -> FastAPI:
    logging.basicConfig(format="%(asctime)s %(levelname)s %(message)s")
    require_ffmpeg()
    kind = os.environ.get("BOOTH_CAMERA", "fake")
    try:
        if kind == "fake":
            camera = SimulatedCamera()
        elif kind == "gphoto":
            from .gphoto import GPhotoCamera

            camera = GPhotoCamera()
        else:
            raise SystemExit(f"BOOTH_CAMERA must be fake or gphoto, not {kind!r}")
        db = Database(os.environ.get("DATABASE_URL", "postgresql://booth@127.0.0.1:5433/booth"))
        db.prepare(wait_seconds=60)
        store = PhotoStore(Path(os.environ.get("BOOTH_DATA", "../../data")), db)
        return create_app(Booth(camera, store, sharing_from_env(store)))
    except ValidationError as error:
        raise SystemExit(f"BOOTH_SHUTTER, BOOTH_APERTURE or BOOTH_ISO cannot be used: {error}") from error
