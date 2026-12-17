"""Small canvas copies of bundled screenshots:
public/screens/** -> public/thumbs/**.webp (640px) and public/thumbs-sm/**.webp (240px)

The canvas draws cards ~300px wide, so 640px covers zoom 1x on 2x screens and
240px covers zoomed-out overviews. Full-size files stay for the detail view. Re-run after adding screenshots;
existing up-to-date thumbs are skipped.
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "public"
SRC = ROOT / "screens"
TIERS = [(ROOT / "thumbs", 640, 70), (ROOT / "thumbs-sm", 240, 60)]

made = skipped = 0
before = after = 0
for path in sorted(SRC.rglob("*")):
    if path.suffix.lower() not in {".webp", ".jpg", ".jpeg", ".png"}:
        continue
    before += path.stat().st_size
    for dst, width, quality in TIERS:
        out = (dst / path.relative_to(SRC)).with_suffix(".webp")
        if out.exists() and out.stat().st_mtime >= path.stat().st_mtime:
            skipped += 1
            after += out.stat().st_size
            continue
        out.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(path) as im:
            im = im.convert("RGBA") if im.mode in ("P", "LA") else im
            im = im.convert("RGB")
            if im.width > width:
                im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
            im.save(out, "WEBP", quality=quality, method=6)
        made += 1
        after += out.stat().st_size
print(f"made {made}, up to date {skipped}; originals {before/1e6:.1f} MB, thumbs {after/1e6:.1f} MB")
