# make-icons: turns store/icon-source.png (from tools/make-store-art.js) into the app's icons and the Play icon, and
# writes the store name on the banner and on the trailer's last picture.
#   python tools/make-icons.py      (needs Pillow and fonttools with brotli, to read the game's lettering)
import io
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
STORE = ROOT / "store"
RESOURCES = ROOT / "android" / "Resources"

# Each Android screen density's folder and its icon size in pixels
DENSITIES = {
    "drawable": 192,
    "drawable-mdpi": 48,
    "drawable-hdpi": 72,
    "drawable-xhdpi": 96,
    "drawable-xxhdpi": 144,
    "drawable-xxxhdpi": 192,
}

CREAM = (255, 240, 205)
DARK = (24, 18, 10)


def lettering(size):
    """The game's typewriter lettering at a size."""
    font = TTFont(ROOT / "assets" / "fonts" / "special-elite.woff2")
    font.flavor = None
    plain = io.BytesIO()
    font.save(plain)
    plain.seek(0)
    return ImageFont.truetype(plain, size)


def write_centred(picture, words, top, size, colour=CREAM):
    """Words across the middle of a picture, with a dark edge so they read on any sky."""
    draw = ImageDraw.Draw(picture)
    font = lettering(size)
    edge = max(2, size // 16)
    draw.text((picture.width // 2, top), words, font=font, fill=colour, anchor="mt", stroke_width=edge, stroke_fill=DARK)


def make_icons():
    """The Play icon (512) and one icon for each screen density."""
    square = Image.open(STORE / "icon-source.png").convert("RGB")
    square.resize((512, 512), Image.LANCZOS).save(STORE / "icon-512.png")

    # For each density: its own folder and size
    for folder, size in DENSITIES.items():
        target = RESOURCES / folder
        target.mkdir(parents=True, exist_ok=True)
        square.resize((size, size), Image.LANCZOS).save(target / "icon.png")


def make_banner():
    """The 1024 x 500 banner (feature graphic) with the store name across the sky."""
    picture = Image.open(STORE / "banner-source.png").convert("RGB")
    write_centred(picture, "BOCAGE TACTICS", 44, 104)
    write_centred(picture, "WW2 1944", 158, 46, (255, 217, 138))
    picture.save(STORE / "feature-graphic.png")


def make_title():
    """The trailer's last picture, 1920 x 1080, and the short's."""
    picture = Image.open(STORE / "title-source.png").convert("RGB")
    write_centred(picture, "BOCAGE TACTICS", 120, 190)
    write_centred(picture, "WW2 1944", 330, 84, (255, 217, 138))
    write_centred(picture, "14 battles, played offline", 930, 64)
    picture.save(STORE / "videos" / "title.png")

    # And the upright short's, 1080 x 1920
    picture = Image.open(STORE / "tall-source.png").convert("RGB")
    write_centred(picture, "BOCAGE", 420, 210)
    write_centred(picture, "TACTICS", 640, 210)
    write_centred(picture, "WW2 1944", 880, 90, (255, 217, 138))
    picture.save(STORE / "videos" / "title-tall.png")


if __name__ == "__main__":
    make_icons()
    make_banner()
    make_title()
    print("Icons, banner and title saved")
