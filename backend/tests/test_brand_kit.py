"""Brand kit and copy pack for the official accounts (issue #85)."""

from __future__ import annotations

import re
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[2]
BRAND_ROOT = REPO_ROOT / "brand"
IMAGE_ROOT = BRAND_ROOT / "images"
COPY_ROOT = BRAND_ROOT / "copy"
README = BRAND_ROOT / "README.md"
NAMING = BRAND_ROOT / "naming.md"
FACTS = BRAND_ROOT / "facts.md"
ROOT_README = REPO_ROOT / "README.md"

PLATFORMS = (
    "youtube",
    "vk",
    "telegram",
    "instagram",
    "rutube",
    "tiktok",
    "ok",
    "facebook",
    "bandcamp",
)
PLATFORM_NAMES = frozenset(PLATFORMS)
SIZE_CELL = re.compile(r"^(\d+)[x\u00d7](\d+)$", re.IGNORECASE)
COPY_FILES = {
    "short-en.txt": ("D.E.R.F.", "Deutsch", "English", "Русский", "Français"),
    "long-en.txt": ("D.E.R.F.", "Alexey Dobrov", "Stanislav Nazarov", "Andrey Filippov"),
    "short-ru.txt": ("D.E.R.F.", "Deutsch", "English", "Русский", "Français"),
    "long-ru.txt": ("D.E.R.F.", "Алексей Добров", "Станислав Назаров", "Андрей Филиппов"),
    "short-de.txt": (
        "D.E.R.F.",
        "Deutsch",
        "English",
        "Русский",
        "Français",
        "Sankt Petersburg",
        "Hard Rock",
    ),
    "short-fr.txt": (
        "D.E.R.F.",
        "Deutsch",
        "English",
        "Русский",
        "Français",
        "Saint-Pétersbourg",
        "hard rock",
    ),
}
PUBLIC_NAME_OUTSIDE_HANDLE = re.compile(r"(?i)(?<![a-z0-9_.])derf(?![a-z0-9_.])")
SITE_URL = "https://derfband.com"
PUBLIC_EMAIL = "D.E.R.F.Metal.Band@gmail.com"
OFFICIAL_LINKS = (
    "https://derfband.com",
    "https://vk.com/derfmusic",
    "https://www.youtube.com/@D_E_R_F",
    "https://vkvideo.ru/@derfmusic/all",
    "https://band.link/UXd3W",
    "https://band.link/SJMpv",
    "https://t.me/derfmusic",
    "https://open.spotify.com/artist/1g3kmesF1yDv9H0UspSfMJ",
    "https://music.yandex.ru/artist/24485245",
    "https://vk.com/artist/195301243240341639",
    "https://music.apple.com/us/artist/derf/585370415",
    "https://www.deezer.com/artist/337054041",
    "https://zvuk.com/artist/213350202",
    "https://music.youtube.com/channel/UCaOCRCAA9UuWJBdMyh_Dhjw",
    "https://music.mts.ru/artist/24485245",
    "https://www.tiktok.com/@derfmusic",
    "https://www.instagram.com/derf.band/",
    "https://musicbrainz.org/artist/2eb66e08-5199-4f3b-9508-82dff8564ea9",
    "https://www.discogs.com/artist/18723837-D-E-R-F",
    "https://www.wikidata.org/wiki/Q142843594",
)
LINEUP_EN = (
    "Alexey Dobrov — guitar and vocals",
    "Stanislav Nazarov — drums and vocals",
    "Andrey Filippov — bass and vocals",
)
LINEUP_RU = (
    (
        "\u0410\u043b\u0435\u043a\u0441\u0435\u0439 \u0414\u043e\u0431\u0440\u043e\u0432 \u2014 "
        "\u0433\u0438\u0442\u0430\u0440\u0430 \u0438 \u0432\u043e\u043a\u0430\u043b"
    ),
    (
        "\u0421\u0442\u0430\u043d\u0438\u0441\u043b\u0430\u0432 "
        "\u041d\u0430\u0437\u0430\u0440\u043e\u0432 \u2014 "
        "\u0443\u0434\u0430\u0440\u043d\u044b\u0435 \u0438 \u0432\u043e\u043a\u0430\u043b"
    ),
    (
        "\u0410\u043d\u0434\u0440\u0435\u0439 \u0424\u0438\u043b\u0438\u043f\u043f\u043e\u0432 "
        "\u2014 \u0431\u0430\u0441 \u0438 \u0432\u043e\u043a\u0430\u043b"
    ),
)


def read_text(path: Path) -> str:
    """Return the UTF-8 text of ``path``."""
    return path.read_text(encoding="utf-8")


def image_path(platform: str, kind: str) -> Path:
    """Return the pack path for one platform avatar or cover."""
    suffix = ".png" if kind == "avatar" else ".jpg"
    return IMAGE_ROOT / f"{platform}-{kind}{suffix}"


def read_documented_image_sizes() -> dict[tuple[str, str], tuple[int, int]]:
    """Parse avatar and cover sizes from the brand-kit README table."""
    sizes: dict[tuple[str, str], tuple[int, int]] = {}
    for raw_line in read_text(README).splitlines():
        line = raw_line.strip()
        if not line.startswith("|"):
            continue
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        if len(cells) != 3 or cells[0] not in PLATFORM_NAMES:
            continue
        avatar = SIZE_CELL.fullmatch(cells[1])
        cover = SIZE_CELL.fullmatch(cells[2])
        assert avatar is not None, line
        assert cover is not None, line
        sizes[(cells[0], "avatar")] = (int(avatar.group(1)), int(avatar.group(2)))
        sizes[(cells[0], "cover")] = (int(cover.group(1)), int(cover.group(2)))
    return sizes


def image_has_visible_mark(image: Image.Image) -> bool:
    """Return whether the image has both a dark ground and a light mark."""
    extrema = image.convert("RGB").getextrema()
    lows = [low for low, _high in extrema]
    highs = [high for _low, high in extrema]
    return min(lows) < 40 and max(highs) > 80


def test_brand_readme_says_the_pack_does_not_post():
    readme = read_text(README)
    assert "does not post" in readme
    assert "D.E.R.F." in readme
    for platform in PLATFORMS:
        assert platform in readme
    root = read_text(ROOT_README)
    assert "`brand/`" in root


def test_naming_rule_requires_the_dotted_public_name():
    naming = read_text(NAMING)
    assert "D.E.R.F." in naming
    assert "Derf" in naming
    assert "public name" in naming.lower()


def test_facts_list_lineup_email_site_and_official_links():
    facts = read_text(FACTS)
    for line in LINEUP_EN + LINEUP_RU:
        assert line in facts
    assert PUBLIC_EMAIL in facts
    assert SITE_URL in facts
    for url in OFFICIAL_LINKS:
        assert url in facts
    assert "Maria Nazarova" in facts
    assert "Мария Назарова" in facts


def test_copy_files_carry_the_required_bios():
    for filename, needles in COPY_FILES.items():
        text = read_text(COPY_ROOT / filename)
        for needle in needles:
            assert needle in text, f"{filename} missing {needle}"
        assert PUBLIC_NAME_OUTSIDE_HANDLE.search(text) is None, filename
        if filename.startswith("short-"):
            assert len(text.strip()) <= 150, filename
        if filename.startswith("long-"):
            assert SITE_URL in text
            assert PUBLIC_EMAIL in text
            assert len(text.strip()) > 150, filename


def test_copy_directory_holds_only_the_required_bios():
    names = {path.name for path in COPY_ROOT.iterdir() if path.is_file()}
    assert names == set(COPY_FILES)


def test_avatar_and_cover_files_match_platform_sizes():
    documented = read_documented_image_sizes()
    assert set(documented) == {
        (platform, kind) for platform in PLATFORMS for kind in ("avatar", "cover")
    }
    for platform in PLATFORMS:
        for kind in ("avatar", "cover"):
            path = image_path(platform, kind)
            assert path.is_file(), path.name
            with Image.open(path) as image:
                assert image.size == documented[(platform, kind)], path.name
                assert image_has_visible_mark(image), path.name
                if kind == "avatar":
                    assert image.format == "PNG", path.name
                    assert image.mode in {"RGB", "RGBA"}, path.name
                else:
                    assert image.format == "JPEG", path.name
                    assert image.mode == "RGB", path.name


def test_pack_copy_never_uses_derf_as_the_public_name():
    texts = [read_text(README), read_text(FACTS)]
    texts.extend(read_text(COPY_ROOT / filename) for filename in COPY_FILES)
    for text in texts:
        stripped = (
            text.replace("derfband.com", "")
            .replace("derfmusic", "")
            .replace("@D_E_R_F", "")
            .replace("@derf.band", "")
            .replace("music.apple.com/us/artist/derf/585370415", "")
            .replace("D.E.R.F.", "")
        )
        assert PUBLIC_NAME_OUTSIDE_HANDLE.search(stripped) is None
