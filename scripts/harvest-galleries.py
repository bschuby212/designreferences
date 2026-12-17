#!/usr/bin/env python3
"""Fill the library from the reference galleries that publish their pages openly.

    python3 scripts/harvest-galleries.py            # fetch, dedupe, write
    python3 scripts/harvest-galleries.py --limit 5  # quick run

Sources: One Page Love, SaaS Landing Page, Minimal Gallery and Httpster. Each
allows ordinary crawling in robots.txt; requests are spaced out and cached in
scripts/.cache/galleries so a rerun does not hit the sites again.

Sites that answer servers with a bot check (Page Flows, Land-book, Lapa Ninja,
Nicelydone, Siteinspire) or only render items in the browser (Refero, Collect
UI, Cosmos, Savee) are not harvested: getting past those checks is not
something this script does.

Every reference gets real screenshots: a full-length capture becomes 2-5
evenly spaced 1440 x 1080 frames, Httpster's several viewport captures become
the carousel. Duplicates are removed before anything is written:
  * the same website featured on several galleries (normalised name),
  * a reference whose first frame looks like one already in the library
    (difference hash against every existing seed screen),
  * the same item link.
Output: public/screens/galleries/... and src/lib/storage/gallery-seeds.ts.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "scripts", ".cache", "galleries")
PUBLIC = os.path.join(ROOT, "public", "screens", "galleries")
TARGET = os.path.join(ROOT, "src", "lib", "storage", "gallery-seeds.ts")
SEEDS = os.path.join(ROOT, "src", "lib", "storage", "seed-examples.ts")
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
DELAY = 1.0
FRAME_W, FRAME_H = 1440, 1080
OUT_W = 1280

_last = 0.0


def fetch(url: str, binary: bool = False):
    """GET with a disk cache and a polite delay between live requests."""
    global _last
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest())
    if os.path.exists(path):
        data = open(path, "rb").read()
    else:
        wait = DELAY - (time.time() - _last)
        if wait > 0:
            time.sleep(wait)
        request = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(request, timeout=60) as response:
            data = response.read()
        _last = time.time()
        open(path, "wb").write(data)
    return data if binary else data.decode("utf-8", "ignore")


def unique(items):
    seen, out = set(), []
    for item in items:
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out


def og_image(page: str) -> str:
    match = re.search(r'property="og:image"[^>]*content="([^"]+)"|content="([^"]+)"[^>]*property="og:image"', page)
    return html.unescape(match.group(1) or match.group(2)) if match else ""


def page_title(page: str) -> str:
    match = re.search(r"<title[^>]*>(.*?)</title>", page, re.S)
    return html.unescape(match.group(1)).strip() if match else ""


def uncropped(url: str) -> str:
    return re.sub(r"/cdn-cgi/image/[^/]+/", "/", url)


# ---------------------------------------------------------------- sources


def listing(urls: list[str], pattern: str, skip: set[str], limit: int) -> list[str]:
    found: list[str] = []
    for url in urls:
        for link in re.findall(pattern, fetch(url)):
            slug = link.rstrip("/").rsplit("/", 1)[-1]
            if slug in skip or link in found:
                continue
            found.append(link)
        if len(found) >= limit:
            break
    return found[:limit]


OPL_SKIP = {"feed", "about", "letters", "articles", "inspiration", "templates", "sections", "typefaces",
            "free-templates", "mcp", "favicons", "glossary", "font-pairings", "font-alternatives", "tools",
            "api", "hire", "submit", "sponsor", "legal", "privacy"}
MG_SKIP = {"wp-json", "websites", "templates", "tools", "about", "submit", "bookmarks", "subscribe",
           "sponsor", "legal"}
SLP_SKIP = {"feed", "wp-json", "pricing", "about-us", "features", "blog", "testimonials", "faq",
            "contact-us", "mobbin"}


def one_page_love(genre: str, category: str, limit: int):
    pages = [f"https://onepagelove.com/genre/{genre}"] + [
        f"https://onepagelove.com/genre/{genre}/page/{n}" for n in range(2, 8)
    ]
    for url in listing(pages, r'href="(https://onepagelove\.com/[a-z0-9-]+)"', OPL_SKIP, limit):
        page = fetch(url)
        image = og_image(page)
        if "opl-screenshot" not in image:
            continue
        yield {
            "site": "One Page Love",
            "url": url,
            "name": re.sub(r"\s*[—|-]\s*One Page.*$", "", page_title(page)),
            "images": [uncropped(image)],
            "fullPage": True,
            "category": category,
        }


def saas_landing_page(limit: int):
    pages = ["https://saaslandingpage.com/"] + [f"https://saaslandingpage.com/page/{n}/" for n in range(2, 8)]
    for url in listing(pages, r'href="(https://saaslandingpage\.com/[a-z0-9-]+/)"', SLP_SKIP, limit):
        page = fetch(url)
        image = og_image(page)
        if "/uploads/" not in image:
            continue
        external = [
            link for link in re.findall(r'href="(https?://[^"]+)"', page)
            if not re.search(r"saaslandingpage|saasinterface|gmpg\.org|framer\.website|twitter|x\.com|facebook|linkedin|instagram|google", link)
        ]
        name = re.sub(r"\s*-\s*SaaS Landing Page$", "", page_title(page))
        yield {
            "site": "SaaS Landing Page",
            "url": url,
            "name": re.sub(r"\s+(landing\s+)?page$", "", name, flags=re.I),
            "domain": urllib.parse.urlparse(external[0]).hostname if external else "",
            "images": [image],
            "fullPage": True,
            "category": "Web & Landing Pages",
        }


def minimal_gallery(path: str, category: str, limit: int):
    base = f"https://minimal.gallery/{path}"
    pages = [base] + [f"{base}page/{n}/" for n in range(2, 8)]
    for url in listing(pages, r'href="(https://minimal\.gallery/[a-z0-9-]+/)"', MG_SKIP, limit):
        page = fetch(url)
        image = og_image(page)
        if "/uploads/" not in image:
            continue
        full = re.sub(r"-\d+x\d+(\.\w+)$", r"\1", image)
        domain = re.sub(r"_$", "", full.rsplit("/", 1)[-1].rsplit(".", 1)[0])
        yield {
            "site": "Minimal Gallery",
            "url": url,
            "name": re.sub(r"\s+on Minimal Gallery$", "", page_title(page)),
            "domain": domain if "." in domain else "",
            "images": [full, image],
            "fullPage": False,
            "category": category,
        }


def httpster(limit: int):
    data = json.loads(fetch("https://httpster.net/websites.json"))
    for entry in [w for w in data["websites"] if not w.get("sponsored")][: limit * 2]:
        url = urllib.parse.urljoin("https://httpster.net/", entry["url"])
        page = fetch(url)
        lead = og_image(page)
        stem = re.search(r"/([^/]+?)-\d\d-[^/]+$", lead)
        if not stem:
            continue
        domain = stem.group(1)
        shots = unique(
            urllib.parse.urljoin("https://httpster.net/", src)
            for src in re.findall(rf'(?:src|href)="([^"]*/{re.escape(domain)}-\d\d-[^"]+\.(?:webp|jpg|png))"', page)
        )
        # One file per numbered capture, in order.
        by_number: dict[str, str] = {}
        for shot in shots:
            number = re.search(rf"{re.escape(domain)}-(\d\d)-", shot).group(1)
            by_number.setdefault(number, shot)
        images = [by_number[n] for n in sorted(by_number)][:5] or [lead]
        yield {
            "site": "Httpster",
            "url": url,
            "name": entry["title"],
            "domain": domain,
            "images": images,
            "fullPage": False,
            "category": "Web & Landing Pages",
        }
        limit -= 1
        if limit == 0:
            break


# ---------------------------------------------------------------- images


def dhash(image: Image.Image) -> int:
    small = image.convert("L").resize((17, 16))
    px = list(small.getdata())
    bits = 0
    for y in range(16):
        for x in range(16):
            bits = (bits << 1) | (px[y * 17 + x] > px[y * 17 + x + 1])
    return bits


def frames_for(item: dict) -> list[Image.Image]:
    frames: list[Image.Image] = []
    for url in item["images"]:
        try:
            image = Image.open(io.BytesIO(fetch(url, binary=True))).convert("RGB")
        except Exception:
            continue
        width, height = image.size
        frame_h = round(width * FRAME_H / FRAME_W)
        if item["fullPage"] and height >= frame_h * 1.6:
            lower = height - frame_h
            tall = height / frame_h
            count = 2 if tall < 2.6 else min(5, max(3, round(tall / 2.2)))
            for index in range(count):
                top = round(lower * index / (count - 1))
                frames.append(image.crop((0, top, width, top + frame_h)))
        else:
            frames.append(image)
        if not item["fullPage"] and frames:
            # Viewport galleries: every listed capture is its own frame.
            continue
        break
    if item["site"] == "Minimal Gallery":
        frames = frames[:1]
    return frames


def save(frames: list[Image.Image], folder: str) -> list[str]:
    os.makedirs(folder, exist_ok=True)
    srcs = []
    for index, frame in enumerate(frames, start=1):
        if frame.width > OUT_W:
            frame = frame.resize((OUT_W, round(frame.height * OUT_W / frame.width)), Image.LANCZOS)
        path = os.path.join(folder, f"{index:02d}.webp")
        frame.save(path, "WEBP", quality=72, method=6)
        srcs.append("/" + os.path.relpath(path, os.path.join(ROOT, "public")).replace(os.sep, "/"))
    return srcs


# ---------------------------------------------------------------- dedupe

NAME_NOISE = re.compile(r"\b(the|studio|studios|design|designs|agency|portfolio|website|site|inc|co|app|hq)\b")


def name_key(name: str, domain: str = "") -> str:
    if domain:
        domain = re.sub(r"^www\.", "", domain.lower())
        return domain.split(".")[0]
    words = NAME_NOISE.sub(" ", re.sub(r"[^a-z0-9]+", " ", name.lower()))
    return "".join(words.split())


def existing_library():
    """Names and first-frame hashes of every seed already in the library."""
    text = open(SEEDS, encoding="utf-8").read()
    names = set()
    for title in re.findall(r'title: "([^"]+)"', text):
        app = re.split(r"\s+(?:iOS|Android|Web)\b", title)[0]
        names.add(name_key(app))
    hashes = []
    for src in re.findall(r'screens: \[\s*\{ src: "(/screens/[^"]+)"', text):
        path = os.path.join(ROOT, "public", src.lstrip("/"))
        if os.path.exists(path):
            hashes.append(dhash(Image.open(path)))
    return names, hashes


def ts(value) -> str:
    return json.dumps(value, ensure_ascii=False)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0, help="items per source (default: the plan below)")
    args = parser.parse_args()
    n = lambda default: args.limit or default  # noqa: E731

    sources = [
        lambda: one_page_love("portfolio", "Portfolios", n(18)),
        lambda: one_page_love("landing-page", "Web & Landing Pages", n(14)),
        lambda: saas_landing_page(n(20)),
        lambda: minimal_gallery("tag/portfolio/", "Portfolios", n(18)),
        lambda: minimal_gallery("", "Web & Landing Pages", n(14)),
        lambda: httpster(n(18)),
    ]

    names, hashes = existing_library()
    links: set[str] = set()
    kept, dropped = [], []
    for source in sources:
        for item in source():
            key = name_key(item["name"], item.get("domain", ""))
            alt = name_key(item["name"])
            if item["url"] in links:
                dropped.append((item, "same link"))
                continue
            if key in names or alt in names:
                dropped.append((item, "same website already in the library"))
                continue
            frames = frames_for(item)
            if not frames:
                dropped.append((item, "no screenshot"))
                continue
            lead = dhash(frames[0])
            if any(bin(lead ^ other).count("1") <= 6 for other in hashes):
                dropped.append((item, "same screenshot already in the library"))
                continue
            slug = re.sub(r"[^a-z0-9]+", "-", item["url"].rstrip("/").rsplit("/", 1)[-1].lower()).strip("-")
            site_slug = re.sub(r"[^a-z0-9]+", "-", item["site"].lower())
            item["key"] = f"gallery-{site_slug}-{slug}"
            item["screens"] = save(frames, os.path.join(PUBLIC, site_slug, slug))
            names.update({key, alt})
            links.add(item["url"])
            hashes.append(lead)
            kept.append(item)
            print(f"  + {item['site']:<17} {item['name'][:40]:<40} {len(item['screens'])} frame(s) -> {item['category']}")

    for item, reason in dropped:
        print(f"  - {item['site']:<17} {item['name'][:40]:<40} {reason}")

    labels = lambda count: ["Top"] + [f"Section {i}" for i in range(2, count)] + ["Lower"] if count > 1 else ["Reference"]  # noqa: E731
    out = [
        "// Generated by scripts/harvest-galleries.py - do not edit by hand.",
        "// References from open reference galleries, deduplicated against the library.",
        "",
        'import type { ExampleSeed } from "./seed-examples";',
        "",
        "export const GALLERY_SEEDS: ExampleSeed[] = [",
    ]
    for item in kept:
        count = len(item["screens"])
        names_for = labels(count) if item["fullPage"] else (["Reference"] if count == 1 else [f"Screen {i}" for i in range(1, count + 1)])
        note = f"Featured on {item['site']}" + (f" · {item['domain']}" if item.get("domain") else "")
        out += [
            "  {",
            f"    key: {ts(item['key'])},",
            f"    title: {ts(item['name'])},",
            f"    url: {ts(item['url'])},",
            f"    collections: [{ts(item['category'])}],",
            "    screens: [",
            *[f"      {{ src: {ts(src)}, label: {ts(label)} }}," for src, label in zip(item["screens"], names_for)],
            "    ],",
            f"    tags: [{ts(item['site'].lower())}],",
            f"    notes: {ts(note)},",
            f"    source: {ts(item['site'])},",
            '    aspect: "landscape",',
            "  },",
        ]
    out.append("];")
    open(TARGET, "w", encoding="utf-8").write("\n".join(out) + "\n")
    print(f"\nKept {len(kept)}, dropped {len(dropped)} -> {os.path.relpath(TARGET, ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
