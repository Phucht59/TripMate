"""Generate the normal-to-bold WOFF2 from the OFL source shipped with TripMate."""
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FONTS = Path(__file__).resolve().parents[1] / "apps/web/public/assets/fonts"


def rebuild():
    source = TTFont(FONTS / "Newsreader.ttf", recalcTimestamp=False)
    chars = source.getBestCmap()
    face = instantiateVariableFont(source, {"wght": (400, 800)}, optimize=False)
    face.flavor = "woff2"
    target = FONTS / "Newsreader-400-800.woff2"
    face.save(target)
    check = TTFont(target)
    axes = {a.axisTag: (a.minValue, a.maxValue) for a in check["fvar"].axes}
    if axes != {"wght": (400, 800), "opsz": (6, 72)} or check.getBestCmap() != chars:
        raise ValueError("Incomplete character map or unexpected variable font axes")
    print(target.name, len(chars), "code points,", target.stat().st_size, "bytes")


if __name__ == "__main__":
    rebuild()
