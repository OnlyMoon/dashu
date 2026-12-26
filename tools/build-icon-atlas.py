#!/usr/bin/env python3
"""Pack the 170 skill icons into one WebP sprite atlas.

Input : vendor/cbg/skill-icons.js (40x40 JPEG data URIs keyed by skill name)
Output: assets/icons/skill-atlas.webp
        generated/icon-atlas.json (layout + name -> atlas index)

The web page renders each icon as a CSS background crop of this single image,
so preloading needs one request/decode instead of 170 data URIs.
"""
from __future__ import annotations

import base64
import io
import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "vendor" / "cbg" / "skill-icons.js"
OUT_IMAGE = ROOT / "assets" / "icons" / "skill-atlas.webp"
OUT_META = ROOT / "generated" / "icon-atlas.json"
URL = "assets/icons/skill-atlas.webp"

TILE = 40
GAP = 1
PADDING = 1
COLUMNS = 17
EXPECTED = 170
QUALITY = 85

ICON_RE = re.compile(r'"([^"]+)"\s*:\s*"data:image/jpeg;base64,([^"]+)"')

# 可选覆盖表：按技能名替换对应格的图标。
# 2026-12-18 按用户要求，高级必杀 / 高级偷袭 / 高级连击 / 高级强力 /
# 高级吸血 / 高级夜战 / 高级防御 已从即梦重绘版还原为 vendor/cbg 原图，
# 因此当前保持为空；以后如需再次接入自定义图标，再按 "技能名": 源图 填入。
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

    decoded_bytes = 0
    override_count = 0
    for index, (name, encoded) in enumerate(entries):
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
            raw = base64.b64decode(encoded)
            decoded_bytes += len(raw)
            try:
                icon = Image.open(io.BytesIO(raw)).convert("RGBA")
            except Exception as exc:  # pragma: no cover - diagnostic path
                raise SystemExit(f"bad icon for {name}: {exc}") from exc
        if icon.size != (TILE, TILE):
            raise SystemExit(f"icon for {name} is {icon.size}, expected {(TILE, TILE)}")
        col = index % COLUMNS
        row = index // COLUMNS
        x = PADDING + col * (TILE + GAP)
        y = PADDING + row * (TILE + GAP)
        atlas.paste(icon, (x, y))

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
        "source": "vendor/cbg/skill-icons.js",
        "overrides": {
            name: str(path.relative_to(ROOT))
            for name, path in sorted(OVERRIDES.items())
        },
        "positions": {name: index for index, (name, _) in enumerate(entries)},
    }
    OUT_META.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    image_bytes = OUT_IMAGE.stat().st_size
    print(f"atlas: {OUT_IMAGE.relative_to(ROOT)} {width}x{height} {image_bytes} bytes "
          f"(from {decoded_bytes} bytes of JPEG)")
    print(f"meta:  {OUT_META.relative_to(ROOT)} ({len(entries)} positions, "
          f"{override_count} overrides)")


if __name__ == "__main__":
    main()
