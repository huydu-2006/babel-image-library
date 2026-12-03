# Surface brief — Explorer (`#/u/:universe/:address`)

## Direction contract

**THESIS.** The library is read like an engraved star atlas under a night sky, not presented like an
app dashboard. The page refuses the category default — a grid of card previews with a search box — and
gives one plate at a time, mounted, captioned, addressable.

**OWN-WORLD.** Ink blue-black ground with a faint engraved coordinate grid; parchment ink; bronze plate
marks, coordinates and active states; serif for names and prose, monospace for addresses and
measurements; one authored motion, a bronze exposure sweep across the plate when the location changes.

**STORY.** The visitor understands within a viewport that the address below the plate *is* the picture:
stepping ±1 changes only the last pixels, searching an upload yields an exact address, and the space is
larger than anything ever photographed. They leave either by wandering, by finding, or by copying a
location.

**FIRST VIEWPORT.** A centred content column: universe name in serif with one mono measurement line, two
quiet actions (new tab, embed code), the plate mounted at `min(100%, 54vh)` with corner ticks and a
caption row (`Vị trí`, short hex, character count), then the instrument control bar — prev / next /
random / play / speed / bookmark — so navigation is reachable without scrolling. The right rail lists
the six shelves, visited plates and bookmarks.

**FORM.** Grounded list of seven, ordered by resonance, the roll assigned candidate 3:
1. museum vitrine — one lit plate, brass catalogue plaque; 2. card-catalog cabinet — drawers, typed
labels; **3. observatory star atlas — engraved coordinates, instrument numerals, constellation
vastness (built)**; 4. engraved banknote — guilloché, serial numbers; 5. darkroom under safelight —
slow emergence; 6. teletext terminal — page numbers, mosaic cells; 7. illuminated manuscript with
marginalia. The star atlas wins because the product's subject is immensity plus address, and an atlas
is exactly the form that makes immensity navigable. `seed: 4e2d8297ef1241b4` (direction roll key
`4e2d8297ef1241b4a30b198a9f04b156`, no SEED REFERENCE line was printed).

**FINISH.** unreviewed and undocumented is unfinished; this build ends with the finish review, the
verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Scope

- Visitor mode: Experience for the viewer, Read for About, Operate for search/universes/history.
- Constraints: static bundle, no server, no storage beyond `localStorage`, Vietnamese copy, address in
  the URL fragment, keyboard-first controls, reduced-motion honoured.
- Unresolved decisions: none blocking v1; a web-worker renderer for the Babel shelf is future work.
