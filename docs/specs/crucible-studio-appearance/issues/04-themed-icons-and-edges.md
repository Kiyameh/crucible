Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Make chrome icons inherit parent `currentColor` through CSS masks, keep rating hearts on the rating token, and drive graph strokes/markers from theme CSS variables.

## Context & Spec Reference

- **Satisfies User Stories:** #11–#13, #17, #18
- **Relevant Decisions:** one SVG file per icon; mask + `background-color: currentColor`; no global invert; rating uses `text-rating`; edge vars `--edge-depends` / `--edge-used` / `--edge-idle`.

## Scope & Target Modules

- `template/.crucible/chrome.css` (`.studio-icon` mask rules)
- `template/.crucible/index.html` (icon markup + SVG markers)
- `template/.crucible/rules.html`, `docs.html` (icon markup)
- `template/.crucible/skills-map.js` (`iconImg`, heart nodes, edge stroke)
- Other `iconImg` / heart `<img>` call sites in Studio scripts
- Do not change appearance storage or the three preference buttons.

## Acceptance Criteria

- [x] Decorative icons are mask boxes (not painting the SVG as a black `<img>` bitmap).
- [x] Idle nav / search / close glyphs follow parent `on-surface` / `on-surface-variant` (light in dark theme).
- [x] Icons inside the active primary chip follow `on-primary` (dark glyph on the dark-theme primary fill).
- [x] Heart icons used for ratings use the rating accent in both themes.
- [x] SVG files still use `currentColor` only; no `*-dark.svg` duplicates.
- [x] Map edge strokes and arrowheads use the theme edge variables (light hexes unchanged; dark uses dark-secondary, dark-primary, dark-outline-variant).
- [x] Automated tests pass.

## Implementation & Testing Notes

- `iconImg()` sets `mask-image` from `/icons/{name}.svg` (and `-webkit-mask-image`). Width/height stay as today.
- HTTP can assert `.studio-icon` rules mention `mask` and that `index.html` markers are not hardcoded `#AC3400` / `#FC0867` / `#BDC9C6`.
- Depends on issue 02 so `currentColor` and edge variables exist.

## Comments

- 2026-12-21: Implemented.
