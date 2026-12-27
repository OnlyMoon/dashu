#!/usr/bin/env python3
"""Pack the 170 skill icons into one WebP sprite atlas.

Input : assets/icons/skill-sheet.png (HD sheet), vendor/cbg/skill-icons.js (names)
Output: assets/icons/skill-atlas.webp
        generated/icon-atlas.json (layout + name -> atlas index)

The web page renders each icon as a CSS background crop of this single image,
so preloading needs one request/decode instead of 170 data URIs.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "vendor" / "cbg" / "skill-icons.js"
SHEET = ROOT / "assets" / "icons" / "skill-sheet.png"
OUT_IMAGE = ROOT / "assets" / "icons" / "skill-atlas.webp"
OUT_META = ROOT / "generated" / "icon-atlas.json"
URL = "assets/icons/skill-atlas.webp"

TILE = 90
PADDING = 2
GAP = 2 * PADDING
COLUMNS = 17
EXPECTED = 170
QUALITY = 94

# Measured seams of the supplied sheet. The rows aren't exactly equally spaced.
X = [0, 97, 193, 289, 385, 481, 577, 673, 769, 866, 962, 1058, 1154, 1251, 1347, 1443, 1539, 1635]
Y = [0, 97, 194, 289, 384, 480, 576, 672, 765, 860, 962]

ICON_RE = re.compile(r'"([^"]+)"\s*:\s*"data:image/jpeg;base64,([^"]+)"')

# 可选覆盖表：按技能名替换对应格的图标。
OVERRIDES: dict[str, Path] = {}


def main() -> None:
    source = SRC.read_text(encoding="utf-8")
    entries = ICON_RE.findall(source)
    if len(entries) != EXPECTED:
        raise SystemExit(f"expected {EXPECTED} icons, found {len(entries)}")
    names = [name for name, _ in entries]
    if len(set(names)) != EXPECTED:
        raise SystemExit("duplicate skill names in skill-icons.js")
    unknown_overrides = sorted(set(OVERRIDES) - set(names))
    if unknown_overrides:
        raise SystemExit(f"override names not found in skill-icons.js: {unknown_overrides}")
    missing_overrides = sorted(
        f"{name} -> {path.relative_to(ROOT)}"
        for name, path in OVERRIDES.items()
        if not path.is_file()
    )
    if missing_overrides:
        raise SystemExit(f"missing override icon files: {missing_overrides}")

    rows = (len(entries) + COLUMNS - 1) // COLUMNS
    width = PADDING * 2 + COLUMNS * TILE + (COLUMNS - 1) * GAP
    height = PADDING * 2 + rows * TILE + (rows - 1) * GAP
    atlas = Image.new("RGBA", (width, height), (0, 0, 0, 0))

    sheet = Image.open(SHEET).convert("RGBA")
    if sheet.size != (X[-1], Y[-1]) or (len(X)-1, len(Y)-1) != (COLUMNS, rows):
        raise SystemExit("check the HD sheet dimensions and seam coordinates")
    override_count = 0
    for index, name in enumerate(names):
        row, col = divmod(index, COLUMNS)
        override_path = OVERRIDES.get(name)
        if override_path is not None:
            try:
                icon = Image.open(override_path).convert("RGBA")
            except Exception as exc:  # pragma: no cover - diagnostic path
                raise SystemExit(f"bad override icon for {name}: {exc}") from exc
            if icon.width != icon.height:
                raise SystemExit(f"override icon for {name} must be square, got {icon.size}")
            if icon.size != (TILE, TILE):
                icon = icon.resize((TILE, TILE), Image.Resampling.LANCZOS)
            override_count += 1
        else:
            left = (X[col] + X[col+1] - TILE) // 2
            top = (Y[row] + Y[row+1] - TILE) // 2
            icon = sheet.crop((left, top, left + TILE, top + TILE))
        x = PADDING + col * (TILE + GAP)
        y = PADDING + row * (TILE + GAP)
        atlas.paste(icon, (x, y))
        # Extrude edge pixels into the gutter for fractional CSS scaling.
        for offset in range(PADDING):
            atlas.paste(icon.crop((0, 0, 1, TILE)), (x-1-offset, y))
            atlas.paste(icon.crop((TILE-1, 0, TILE, TILE)), (x+TILE+offset, y))
        for offset in range(PADDING):
            for src_y, dst_y in ((y, y-1-offset), (y+TILE-1, y+TILE+offset)):
                strip = atlas.crop((x-PADDING, src_y, x+TILE+PADDING, src_y+1))
                atlas.paste(strip, (x-PADDING, dst_y))

    OUT_IMAGE.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT_IMAGE, "WEBP", quality=QUALITY, method=6)

    metadata = {
        "url": URL,
        "columns": COLUMNS,
        "rows": rows,
        "tile": TILE,
        "gap": GAP,
        "padding": PADDING,
        "width": width,
        "height": height,
        "count": len(entries),
        "quality": QUALITY,
        "source": SHEET.relative_to(ROOT).as_posix(),
        "overrides": {
            name: str(path.relative_to(ROOT))
            for name, path in sorted(OVERRIDES.items())
        },
        "positions": {name: index for index, (name, _) in enumerate(entries)},
    }
    OUT_META.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    image_bytes = OUT_IMAGE.stat().st_size
    print(f"atlas: {OUT_IMAGE.relative_to(ROOT)} {width}x{height} {image_bytes} bytes "
          f"(from {SHEET.name})")
    print(f"meta:  {OUT_META.relative_to(ROOT)} ({len(entries)} positions, "
          f"{override_count} overrides)")


if __name__ == "__main__":
    main()
