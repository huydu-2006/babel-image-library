# PRODUCT.md — Babel Image Library

## What it is

A **bijective image library**: every possible image of a chosen size and palette exists exactly once, at a
location that is a string of hexadecimal digits. The image is computed from the location in the browser.
There is no database, no server, no storage, no network call, and no random number involved in generation:
the same location always produces the same image, on every machine, forever.

Inspired by Jorge Luis Borges' *La biblioteca de Babel* (1941) and the Babel Image Archives.

## Who it is for

- Curious visitors who want to feel the vertigo of a space too large to hold every image.
- Pixel-art and generative-art lovers who want to explore an infinite deterministic atlas.
- Developers who want an embeddable, dependency-free engine (ES module + CLI + postMessage-style URL API).

## Jobs to be done

1. **Wander** — open a location, see the image, step to neighbours (±1), jump somewhere random.
2. **Find** — upload or drop an image; get the exact location where that image lives in the library.
3. **Share** — copy a location or a deep link; anyone reopening it sees the identical image.
4. **Understand** — a short, honest explanation of the mathematics (bijection, no compression, no claims of magic).
5. **Embed** — drop a viewer into another page via iframe or the ESM library.

## Surface modes

- **Experience** for the viewer (the artifact leads; the interface recedes — a museum vitrine, not a dashboard).
- **Read** for the About page.
- **Operate** for the search, universes and history utilities (predictable, scan-friendly, keyboard-first).

## Product truth that must not be softened

- 99.9999…% of the library is static noise. The About page says so plainly; the interface never promises a
  hidden masterpiece.
- Upload search is **lossy and exact**: the image is resampled to the universe grid and quantised to its
  palette; the location found belongs to the *quantised* image, and the app shows both side by side.
- There is no "search engine": in a bijective library the location is computable, so the result is exact and
  instant — including for images that never existed.
- Legal: no content is stored or transmitted; every image is a function of a public address, like a hash.

## Universes (v1)

| id | grid | palette | address length |
|---|---|---|---|
| lumen | 48×48 | RGB 3/3/2 — 256 colours | 4,608 hex |
| noir | 64×64 | 1-bit grey | 1,024 hex |
| silver | 48×48 | 4-bit grey — 16 shades | 2,304 hex |
| aurora | 96×96 | RGB 2/2/2 — 64 colours | 13,824 hex |
| atlas | 128×128 | RGB 4/4/4 — 4,096 colours | 49,152 hex |
| babel | 640×416 | RGB 4/4/4 — the Archive dimensions | 798,720 hex |

## Non-goals

No accounts, no comments, no server-side storage, no AI generation, no tracking, no ads.
