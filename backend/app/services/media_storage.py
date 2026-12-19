"""Store uploaded media files under MEDIA_ROOT."""

from pathlib import Path
from uuid import uuid4

import aiofiles
from PIL import Image

from app.core.config import settings

MAX_UPLOAD_BYTES = 20 * 1024 * 1024
JPEG_SUFFIXES = frozenset({".jpg", ".jpeg"})
ALLOWED_UPLOAD_SUFFIXES = JPEG_SUFFIXES | frozenset({
    ".png",
    ".gif",
    ".webp",
    ".mp4",
    ".webm",
    ".mp3",
    ".wav",
    ".ogg",
})


class UploadRejected(ValueError):
    """Raised when an upload fails the type or size checks."""


def _upload_suffix(filename: str | None) -> str:
    return Path(filename or "").suffix.lower()


def _matches_magic(suffix: str, header: bytes) -> bool:
    if suffix in JPEG_SUFFIXES:
        return header.startswith(b"\xff\xd8\xff")
    if suffix == ".png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    if suffix == ".gif":
        return header.startswith((b"GIF87a", b"GIF89a"))
    if suffix == ".webp":
        return len(header) >= 12 and header.startswith(b"RIFF") and header[8:12] == b"WEBP"
    if suffix == ".mp4":
        return len(header) >= 8 and header[4:8] == b"ftyp"
    if suffix == ".webm":
        return header.startswith(b"\x1a\x45\xdf\xa3")
    if suffix == ".mp3":
        return header.startswith(b"ID3") or (len(header) >= 2 and header[0] == 0xFF and header[1] & 0xE0 == 0xE0)
    if suffix == ".wav":
        return len(header) >= 12 and header.startswith(b"RIFF") and header[8:12] == b"WAVE"
    if suffix == ".ogg":
        return header.startswith(b"OggS")
    return False


async def save_upload_file(upload_file) -> dict:
    """Write an allowed upload and return its public URLs.

    Args:
        upload_file: The incoming multipart file.

    Returns:
        A dict with `url` and optional `thumbnail` paths under `/media`.

    Raises:
        UploadRejected: The suffix, contents, or size is not allowed.
    """
    suffix = _upload_suffix(upload_file.filename)
    if suffix not in ALLOWED_UPLOAD_SUFFIXES:
        raise UploadRejected("File type is not allowed")

    root = Path(settings.MEDIA_ROOT)
    root.mkdir(parents=True, exist_ok=True)
    uid = uuid4().hex
    filename = f"{uid}{suffix}"
    dest = root / filename
    size = 0
    header = b""
    magic_checked = False
    try:
        async with aiofiles.open(dest, "wb") as out:
            while chunk := await upload_file.read(64 * 1024):
                if not magic_checked:
                    header += chunk
                    if len(header) >= 16:
                        if not _matches_magic(suffix, header[:16]):
                            raise UploadRejected("File contents do not match the declared type")
                        magic_checked = True
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    raise UploadRejected("File is too large")
                await out.write(chunk)
        if not header:
            raise UploadRejected("File is empty")
        if not magic_checked and not _matches_magic(suffix, header):
            raise UploadRejected("File contents do not match the declared type")
    except Exception:
        dest.unlink(missing_ok=True)
        raise

    thumb_name = None
    try:
        img = Image.open(dest)
        img.thumbnail((1200, 1200))
        thumb_name = f"{uid}_thumb.jpg"
        img.convert("RGB").save(root / thumb_name, "JPEG", quality=85)
    except Exception:
        thumb_name = None
    return {"url": f"/media/{filename}", "thumbnail": (f"/media/{thumb_name}" if thumb_name else None)}
