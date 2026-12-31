"""What staff can change from the app: exposure, brightness, filters, the event and the theme. Kept in the database."""

import json
import logging
import os
from pathlib import Path
from typing import Annotated, Literal

import psycopg
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError, field_validator, model_validator

from .db import Database

log = logging.getLogger(__name__)

# From the X-T3's own list. Shutter stops at 1/250: anything faster leaves a dark band with flash.
SHUTTERS = ("1/30", "1/40", "1/50", "1/60", "1/80", "1/100", "1/125", "1/160", "1/200", "1/250")
APERTURES = (
    "f/1.2", "f/1.4", "f/1.6", "f/1.8", "f/2", "f/2.2", "f/2.5", "f/2.8", "f/3.2", "f/3.6", "f/4", "f/4.5", "f/5",
    "f/5.6", "f/6.4", "f/7.1", "f/8", "f/9", "f/10", "f/11", "f/13", "f/14", "f/16", "f/18", "f/20", "f/22",
)  # fmt: skip
ISOS = (
    "160", "200", "250", "320", "400", "500", "640", "800", "1000", "1250", "1600", "2000", "2500", "3200",
    "4000", "5000", "6400",
)  # fmt: skip
FILTER_ID = "^([a-z]{1,20}|custom-[0-9a-f]{8})$"
CHOICES = {"shutter": SHUTTERS, "aperture": APERTURES, "iso": ISOS}

Signed = Annotated[int, Field(ge=-100, le=100)]
Shift = Annotated[int, Field(ge=-9, le=9)]  # the range of a Fujifilm white balance shift
Tone = Annotated[int, Field(ge=-2, le=4)]
Step = Annotated[int, Field(ge=-4, le=4)]
Amount = Annotated[int, Field(ge=0, le=100)]


def from_env(name: str, default: str):
    return Field(default_factory=lambda: os.environ.get(name, default))


class Exposure(BaseModel):
    """The environment sets the values used until staff save their own."""

    model_config = ConfigDict(validate_default=True)

    shutter: Literal[SHUTTERS] = from_env("BOOTH_SHUTTER", "1/125")
    aperture: Literal[APERTURES] = from_env("BOOTH_APERTURE", "f/5.6")
    iso: Literal[ISOS] = from_env("BOOTH_ISO", "200")


class CustomFilter(BaseModel):
    """Names and ranges follow Fujifilm recipes. Everything with a default was added later, so older filters still load."""

    id: Annotated[str, StringConstraints(pattern="^custom-[0-9a-f]{8}$")]
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=18)]
    brightness: Signed
    contrast: Signed
    saturation: Signed
    warmth: Signed
    red: Shift = 0
    green: Shift = 0
    blue: Shift = 0
    film: Literal[
        "as-shot", "velvia", "astia", "classic-chrome", "pro-neg-hi", "pro-neg-std", "eterna", "acros", "acros-ye",
        "acros-r", "acros-g", "monochrome", "monochrome-ye", "monochrome-r", "monochrome-g", "sepia",
    ] = "as-shot"
    dynamic_range: Literal[100, 200, 400] = 100
    chrome: Literal["off", "weak", "strong"] = "off"
    chrome_blue: Literal["off", "weak", "strong"] = "off"
    wb: Literal["auto", "daylight", "shade", "incandescent"] = "auto"
    highlight: Tone = 0
    shadow: Tone = 0
    sharpness: Step = 0
    noise: Step = 0
    clarity: Annotated[int, Field(ge=-5, le=5)] = 0
    fade: Amount
    vignette: Amount
    grain: Amount
    grain_size: Literal["small", "large"] = "large"
    glare: Amount = 0


# How a photo is made upright. "portrait" is the middle of a level camera's picture. The others are the whole picture of
# a camera mounted on its left or right side, seen from behind.
Orientation = Literal["landscape", "portrait", "portrait-left", "portrait-right"]
ImageId = Annotated[str, StringConstraints(pattern="^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$")]

HeadingFont = Literal[
    "figtree", "inter", "montserrat", "poppins", "nunito", "oswald", "bebas-neue", "playfair-display", "lora",
    "cormorant-garamond", "dancing-script", "great-vibes", "pacifico", "caveat",
]  # fmt: skip


class Frame(BaseModel):
    """A finished 4x6 inch design with transparent boxes for the photos. With fewer photos than boxes, they repeat."""

    image: ImageId
    boxes: Annotated[int, Field(ge=1, le=12)]
    photos: Annotated[int, Field(ge=1, le=12)]
    orientation: Literal["auto", "portrait", "landscape"] = "auto"  # of the print; auto follows the image

    @model_validator(mode="after")
    def every_photo_has_a_box(self):
        if self.photos > self.boxes:
            raise ValueError("there are more photos than boxes")
        return self


class Collage(BaseModel):
    """Several photos on one print. What each design looks like is in apps/web/features/collage/lib/collage.ts."""

    enabled: bool = False
    polaroid: bool = False  # while not enabled: the one photo is printed as a polaroid
    polaroid_color: Annotated[str, StringConstraints(pattern="^#[0-9a-f]{6}$")] = "#ffffff"
    photos: Annotated[int, Field(ge=2, le=12)] = 3
    full: bool = False  # one 4x6 inch print in place of two equal strips
    columns: Annotated[int, Field(ge=0, le=4)] = 0  # of a full print; 0 lets the app choose
    design: Literal["plain", "rounded", "line", "film", "polaroid"] = "plain"
    border: Annotated[int, Field(ge=0, le=8)] = 3  # millimeters
    gap: Annotated[int, Field(ge=0, le=8)] = 2  # between the photos, in millimeters
    title: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] = ""  # empty: that of the event
    title_font: Literal["theme", HeadingFont] = "theme"
    title_on_top: bool = False
    subtitle: Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)] = ""  # also a polaroid's caption
    subtitle_font: HeadingFont = "caveat"
    text_size: Annotated[int, Field(ge=50, le=150)] = 100  # of the title and subtitle, in percent
    color: Annotated[str, StringConstraints(pattern="^#[0-9a-f]{6}$")] = "#ffffff"
    background: ImageId | None = None  # a picture in place of the color
    framed: bool = False  # the photos go into `frame`, and the collage settings above are not used
    frame: Frame | None = None

    @model_validator(mode="after")
    def photos_fit_on_a_strip(self):
        if self.photos > 4 and not self.full:
            raise ValueError("a strip has room for 4 photos")
        return self


class Event(BaseModel):
    """The current one, shown on the start screen. All events are in events.py."""

    id: ImageId | None = None
    title: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] = ""
    details: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = ""
    image: ImageId | None = None


class Theme(BaseModel):
    """What each choice looks like is in apps/web/features/theme/constants/theme.ts."""

    color: Annotated[str, StringConstraints(pattern="^(default|#[0-9a-f]{6})$")] = "default"
    mode: Literal["dark", "light"] = "dark"
    heading_font: HeadingFont = "figtree"
    body_font: Literal["figtree", "inter", "montserrat", "poppins", "nunito", "playfair-display", "lora"] = "inter"
    radius: Literal["none", "small", "medium", "large"] = "medium"
    text_size: Literal["small", "medium", "large", "extra-large"] = "medium"


class Settings(BaseModel):
    exposure: Exposure = Field(default_factory=Exposure)
    brightness: Signed = 0
    countdown: Annotated[int, Field(ge=3, le=10)] = 3  # seconds before the photo
    orientation: Orientation = "landscape"  # of new photos
    collage: Collage = Field(default_factory=Collage)
    filters: Annotated[list[CustomFilter], Field(max_length=20)] = []
    # Filters that guests do not get. The unfiltered photo ("none") cannot be hidden.
    hidden: Annotated[
        list[Annotated[str, StringConstraints(pattern=FILTER_ID)]],
        Field(max_length=100),
    ] = []
    # Used until a guest picks another. The app falls back to "none" if guests cannot pick it.
    default_filter: Annotated[str, StringConstraints(pattern=FILTER_ID)] = "none"
    event: Event = Field(default_factory=Event)
    theme: Theme = Field(default_factory=Theme)

    @field_validator("filters")
    @classmethod
    def ids_are_unique(cls, filters):
        if len({filter.id for filter in filters}) != len(filters):
            raise ValueError("two filters share an id")
        return filters

    @field_validator("hidden")
    @classmethod
    def original_stays(cls, hidden):
        if "none" in hidden:
            raise ValueError("the unfiltered photo cannot be hidden")
        return hidden


def usable(saved: dict) -> Settings:
    """One value that this version cannot use must not cost staff their filters and event."""
    kept = {}
    for name, value in saved.items():
        try:
            Settings.model_validate({name: value})
            kept[name] = value
        except ValidationError as error:
            log.error("using the default %s, the saved one cannot be used: %s", name, error)
    return Settings.model_validate(kept)


class SettingsStore:
    def __init__(self, root: Path, db: Database):
        self._old_file = Path(root) / "settings.json"  # used before there was a database
        self._db = db

    def load(self) -> Settings:
        rows = self._db.run("SELECT value FROM settings")
        try:
            if rows:
                return usable(rows[0]["value"])
            if self._old_file.exists():
                settings = usable(json.loads(self._old_file.read_bytes()))
                self.save(settings)
                return settings
        except (OSError, ValueError, AttributeError, psycopg.Error) as error:
            log.error("using the default settings, the saved ones cannot be read: %s", error)
        return Settings()

    def save(self, settings: Settings, remove_unused_pictures: bool = False) -> None:
        """Remove them only when staff save: a picture that they just added is not in the settings until then."""
        frame = settings.collage.frame
        used = [id for id in (settings.event.image, settings.collage.background, frame and frame.image) if id]
        self._db.run(
            "WITH unused AS (DELETE FROM event_images WHERE %s AND id <> ALL(%s::uuid[])"
            " AND NOT EXISTS (SELECT FROM events WHERE events.image = event_images.id))"
            " INSERT INTO settings (value) VALUES (%s)"
            " ON CONFLICT (id) DO UPDATE SET value = excluded.value, updated_at = now()",
            (remove_unused_pictures, used, Jsonb(settings.model_dump())),
        )
