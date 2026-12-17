# Design reference library

Personal visual archive. Paste links or upload screenshots, then browse them in a gallery.

![Library](docs/library-main.png)

```bash
npm install
npm run dev
```

Data stays in this browser (IndexedDB). No account required.

## References

A reference can contain one complete image or several meaningful screens. Cards
and the detail modal share one carousel component for multi-image references:
swipe on touch, use arrows or arrow keys on a pointer, or select a pagination
dot. Single-image references keep the same stable frame without carousel controls.

A reference can belong to several collections at once (`collectionIds`), because
a sign-up flow that starts on a marketing page honestly belongs under Web,
Onboarding and Landing Pages.

## Seeded examples

The examples are generated, not hand written. `src/lib/storage/seed-examples.ts`
is produced by:

```bash
python3 scripts/harvest-mobbin.py     # metadata + flow screens -> scripts/mobbin-data.json
python3 scripts/build-seed-data.py    # screens -> public/screens, seeds -> seed-examples.ts
python3 scripts/make-audit-sheets.py  # contact sheet per reference, for reviewing categories
```

Collections are assigned by looking at the actual interface. Single-image
references remain visible; genuine Mobbin flows receive their available screens,
and long pages receive top, middle, and lower 1440 × 1080 viewport captures.

Seeding is keyed to `SEED_REVISION`: when the seed data changes, seeded rows are
replaced and references you added yourself (no `seedKey`) are left alone.

## Importing from reference sites

Paste a link from any of these and the preview fills in the title, screens,
frame (phone or laptop) and category. The list lives in
`src/lib/preview/sites.ts`; add a site there.

| Kind | Sites |
| --- | --- |
| App & web flows | Mobbin, Refero, Page Flows, Screenlane, Nicelydone, UI Sources |
| Landing pages & sites | Land-book, Lapa Ninja, One Page Love, SaaS Landing Page, Siteinspire, Minimal Gallery, Httpster, Awwwards |
| Shots & moodboards | Dribbble, Behance, Collect UI, Cosmos, Savee, Pinterest, X, Figma |

- Some sites keep items away from servers: Page Flows (and Screenlane, which
  forwards to it), Nicelydone, Land-book and Lapa Ninja put automated requests
  behind a Cloudflare bot check, and Refero and Collect UI render items in the
  browser. Their links are still recognised (source, frame, category,
  duplicates, a title from the link); the dialog asks you to paste or pick the
  screenshot, and several pastes make a carousel. The app never saves a picture
  of a bot-check page or a site-wide share image as your reference.
- Flow pages bring every step into the carousel (only images from the page's
  own image host, so logos and avatars stay out).
- A tall full-page capture (One Page Love, SaaS Landing Page) is split into
  2–5 evenly spaced viewport frames (Top … Lower), like the seeded landing
  pages, so arrows, dots, swipe and keys page through it. Cloudflare-resized
  preview crops are swapped for the full original image.

## Duplicates

One thing, one card. A link is compared by what it points at (the site's own
item id where it has one: Dribbble shot, Land-book site, Mobbin or Refero ID …), so
slugs, `www.`, trailing slashes and `utm_`/`ref` params don't make a second
copy. Two references with the same lead screenshot are also the same thing.

- Adding a link or image you already have shows **Already in your library** with
  a shortcut to the saved card (you can still add it anyway).
- On every load, existing duplicates are folded into one card that keeps the
  favorite, notes, tags, screens and categories of all of them
  (`src/lib/storage/duplicates.ts`).
- Reseeding keeps favorites, notes and tags you put on seeded references.

## QA

Both scripts drive the running dev server with a real browser:

```bash
npm run dev
npm run qa:responsive   # 320/375/390/430/768/1280/1600, overflow, carousels, modal
npm run qa:tabs         # chip counts vs rendered cards, categories, search, filters
```
