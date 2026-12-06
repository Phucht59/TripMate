"""Freeze Inter's optical-size axis while preserving glyphs and variable weights."""

from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "app" / "assets"
FAMILY = "Afterglow Sans"


def main():
    source = ASSETS / "coastal" / "Inter.ttf"
    original = TTFont(source)
    font = instantiateVariableFont(original, {"opsz": 14})
    if font.getBestCmap() != original.getBestCmap():
        raise ValueError("Optical sizing changed character coverage")
    if {axis.axisTag for axis in font["fvar"].axes} != {"wght"}:
        raise ValueError("The variable weight axis must remain available")

    names = font["name"]
    for entry in names.names[:]:
        if entry.nameID not in (1, 3, 4, 6, 16, 21, 25) and entry.nameID < 256:
            continue
        replacement = (
            entry.toUnicode()
            .replace("InterVariable", FAMILY)
            .replace("Inter Variable", FAMILY)
            .replace("Inter", FAMILY)
        )
        if entry.nameID in (6, 25):
            replacement = replacement.replace(" ", "")
        names.setName(replacement, entry.nameID, entry.platformID, entry.platEncID, entry.langID)
    font.recalcTimestamp = False
    output = ASSETS / "afterglow" / "type"
    output.mkdir(parents=True, exist_ok=True)
    target = output / "AfterglowSans.ttf"
    font.save(target)
    output.joinpath("OFL.txt").write_bytes(ASSETS.joinpath("coastal", "Inter-OFL.txt").read_bytes())
    print(
        f"{source.stat().st_size} to {target.stat().st_size} bytes. "
        f"{len(font.getBestCmap())} character mappings preserved."
    )


if __name__ == "__main__":
    main()
