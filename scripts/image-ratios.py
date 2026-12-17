"""Record width/height of every seeded screenshot so the canvas can size each
card to its real shape before the image loads.

Writes src/lib/storage/image-ratios.json: { "<src as in the seeds>": w/h }.
Local files are read from public/; Mobbin CDN images are fetched small (the
ratio is the same at any width). Re-run after changing seed screenshots.
"""
import io, json, re, sys, urllib.request
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SEEDS = [ROOT / "src/lib/storage/seed-examples.ts", ROOT / "src/lib/storage/gallery-seeds.ts"]
OUT = ROOT / "src/lib/storage/image-ratios.json"

srcs = []
for f in SEEDS:
    for s in re.findall(r'src: "([^"]+)"', f.read_text()):
        if s not in srcs:
            srcs.append(s)

ratios, missing = {}, []
for src in srcs:
    try:
        if src.startswith("/"):
            with Image.open(ROOT / "public" / src.lstrip("/")) as im:
                w, h = im.size
        else:
            url = re.sub(r"([?&])w=\d+", r"\1w=240", src)
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=30) as r, Image.open(io.BytesIO(r.read())) as im:
                w, h = im.size
        ratios[src] = round(w / h, 3)
    except Exception as e:  # keep going; the canvas measures these at runtime
        missing.append(f"{src}: {e}")

OUT.write_text(json.dumps(ratios, indent=0, sort_keys=True) + "\n")
print(f"{len(ratios)} ratios written, {len(missing)} missing")
for m in missing[:10]:
    print("  ", m)
