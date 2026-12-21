"""Crop presets and explicit boxes for vertical concert clips."""

from __future__ import annotations

import re
from dataclasses import dataclass

CROP_BOX = re.compile(r"^(\d+):(\d+):(\d+):(\d+)$")
IONOTEKA_WIDESCREEN = "ionoteka_widescreen"
STAGE_720 = "stage_720"
PRESET_IDS = frozenset({IONOTEKA_WIDESCREEN, STAGE_720})
OUTPUT_WIDTH = 1080
OUTPUT_HEIGHT = 1920


@dataclass(frozen=True)
class CropBox:
    """One ffmpeg crop rectangle in source pixels."""

    width: int
    height: int
    x: int
    y: int

    @property
    def filter_value(self) -> str:
        """Return the ``crop=w:h:x:y`` argument for this box."""
        return f"{self.width}:{self.height}:{self.x}:{self.y}"


IONOTEKA_WIDESCREEN_BOX = CropBox(608, 1080, 656, 0)
STAGE_720_SIZE = (405, 720)


def parse_crop(value: object, crop_x: object = None) -> CropBox:
    """Return the crop box named by a preset id, a ``w:h:x:y`` string, or a mapping.

    Args:
        value: Preset id, ``crop=w:h:x:y`` / ``w:h:x:y`` string, or a mapping with
            ``preset`` or ``w``/``h``/``x``/``y``.
        crop_x: Horizontal offset used when ``value`` is the ``stage_720`` preset.

    Returns:
        The resolved crop box.

    Raises:
        ValueError: If the crop is missing, unknown, or incomplete.
    """
    if isinstance(value, dict):
        return _parse_crop_mapping(value)
    if not isinstance(value, str) or not value.strip():
        raise ValueError("crop must be a preset id or crop=w:h:x:y")
    text = value.strip()
    if text.startswith("crop="):
        text = text[5:]
    if text in PRESET_IDS:
        return crop_for_preset(text, crop_x)
    matched = CROP_BOX.fullmatch(text)
    if matched is None:
        raise ValueError(f"unknown crop {value!r}")
    width, height, x, y = (int(part) for part in matched.groups())
    return CropBox(width, height, x, y)


def crop_for_preset(preset: str, crop_x: object = None) -> CropBox:
    """Return the box for a named crop preset.

    Args:
        preset: ``ionoteka_widescreen`` or ``stage_720``.
        crop_x: Horizontal offset required by ``stage_720``.

    Returns:
        The preset crop box.

    Raises:
        ValueError: If the preset is unknown or ``stage_720`` has no ``crop_x``.
    """
    if preset == IONOTEKA_WIDESCREEN:
        return IONOTEKA_WIDESCREEN_BOX
    if preset == STAGE_720:
        if crop_x is None or crop_x == "":
            raise ValueError("stage_720 crop needs crop_x")
        return CropBox(STAGE_720_SIZE[0], STAGE_720_SIZE[1], int(crop_x), 0)
    raise ValueError(f"unknown crop preset {preset!r}")


def _parse_crop_mapping(value: dict) -> CropBox:
    """Return the crop box described by a mapping."""
    if "preset" in value:
        return crop_for_preset(str(value["preset"]), value.get("x", value.get("crop_x")))
    try:
        return CropBox(int(value["w"]), int(value["h"]), int(value["x"]), int(value["y"]))
    except (KeyError, TypeError, ValueError) as exc:
        raise ValueError("crop mapping needs preset or w, h, x, and y") from exc
