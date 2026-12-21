Status: approved

## Problem Statement

Harness Studio is light-only. Stitch already defined a dark palette, but the shipped pages hard-code `light-*` classes, load Tabler icons as `<img>` (so `currentColor` never inherits), and paint graph edges with light hex. A project owner cannot choose appearance, and a dark OS theme does not help.

## Solution

One appearance preference (`system` | `light` | `dark`) on all three routes. `html` gets class `dark` when the resolved theme is dark. Surfaces use semantic color tokens backed by the existing light/dark palettes. Chrome icons inherit the parent text color through a CSS mask. Rating hearts stay on the rating accent. Graph edges and arrow markers follow the same token pair.

## User Stories

1. As a project owner, I want to pick System, Light, or Dark, so that Studio matches how I work.
2. As a project owner, I want the default to be System, so that a first visit follows the OS without a click.
3. As a project owner, I want that choice stored in this browser, so that a reload and a panel change keep it.
4. As a project owner, I want System to track `prefers-color-scheme` live, so that an OS change updates Studio without a reload.
5. As a project owner, I want the first paint to already match the stored or OS theme, so that the page does not flash the other palette.
6. As a project owner, I want the control in the header toolbar (right of Routes visible on Skills; header-right on Rules and Docs), so that it is chrome, not a sidebar group.
7. As a project owner, I want one circular cycle button (system → dark → light → system) whose icon shows the **current preference**, so that System stays the stored choice while the OS is dark.
8. As a project owner, I want an English accessible name (`Appearance: System|Dark|Light`) on that button, so that Studio copy stays English.
9. As a project owner, I want Skills, Rules, and Docs to share the same preference, so that navigation does not reset the theme.
10. As a project owner, I want surfaces, type, borders, and filled chips to use the Stitch dark tokens when resolved theme is dark, so that the dashboard matches the dark mocks.
11. As a project owner, I want chrome icons to follow the parent text color, so that idle nav is light-on-dark and the active primary chip keeps `on-primary` (dark glyph on the light-pink fill).
12. As a project owner, I want rating hearts to stay the rating accent in both themes, so that votes do not look like ordinary chrome icons.
13. As a project owner, I want dependency, used-by, and idle edges (and their arrowheads) to use the dark secondary / primary / outline-variant tokens in dark, so that the map is readable on `#131412`.
14. As a developer, I want one storage key `harness_studio_appearance` with values `system` | `light` | `dark`, so that invalid values fall back to `system`.
15. As a developer, I want `darkMode: 'class'` on `<html>`, so that Tailwind `dark:` and CSS `html.dark` share one switch.
16. As a developer, I want semantic token names (`surface`, `on-surface`, `primary`, …) resolved by CSS variables on `:root` vs `html.dark`, so that markup is not doubled with `light-*` / `dark-*` classes.
17. As a developer, I want icon files to keep a single `currentColor` SVG, so that Studio does not ship a second dark asset per icon.
18. As a developer, I want decorative icons as mask elements (`background-color: currentColor` + `mask-image` from the SVG URL), so that `<img>` isolation does not pin glyphs to black.
19. As a developer, I want resolve and persist logic in `chrome.js` plus a blocking `<head>` script on each page, so that FOUC cannot win.
20. As a developer, I want HTTP tests to see `appearance-cycle` and the head script on `/`, `/rules.html`, and `/docs.html`, so that chrome does not regress to light-only markup.
21. As a project owner, I do not want a project `<select>`, so that one server still means one target.
22. As a project owner, I do not want a Settings page, so that appearance stays a chrome control.

## Implementation Decisions

- Public seams: (1) pure resolve helper (`preference` + `prefersDark` → `light` | `dark`); (2) HTTP GET of the three Studio pages for appearance landmarks and the blocking script. Tests do not drive `localStorage` in a browser.
- Preference: `system` | `light` | `dark`. Default `system`. Storage key `harness_studio_appearance`. Anything else reads as `system`. Persist on click. Votes storage is unchanged.
- Resolved theme: `light` or `dark`. Apply by adding or removing class `dark` on `document.documentElement`. Do not put `dark` on `body` only.
- FOUC: identical blocking script in the `<head>` of `index.html`, `rules.html`, and `docs.html`. It reads storage, reads `matchMedia('(prefers-color-scheme: dark)')`, and sets `html.dark` before first paint. `chrome.js` repeats apply, binds the control, and listens to `change` on that media query while preference is `system`.
- Control: one circular header button, id `appearance-cycle`, immediately after Routes visible on Skills and at the right of the Rules/Docs headers. Cycle order: `system` → `dark` → `light` → `system`. Accent is **border only** (`border-primary`); fill stays `surface-container-lowest`. `aria-label` is `Appearance: System|Dark|Light` for the stored preference. Icon mask: `device-desktop` / `moon` / `sun`.
- Tokens: keep the current light and dark hex values from `tailwind.config.js`. Expose them as CSS variables (`--color-surface`, `--color-on-surface`, `--color-primary`, `--color-on-primary`, `--color-rating`, outline/container variants, etc.). Tailwind color keys used in markup are the semantic names that reference those variables. `:root` holds the light map; `html.dark` holds the dark map. Do not leave page chrome on `bg-light-*` after this feature.
- Icons: `.studio-icon` is a square inline box; `mask-image` / `-webkit-mask-image` is the SVG URL; `background-color: currentColor`. HTML and `iconImg()` use that element (not a raw `<img>` that paints the file). Parent `text-*` sets the glyph. Rating hearts sit in `text-rating` (light and dark accent may differ; both stay the rating token, not `on-surface`).
- Graph: edge stroke and marker fill come from CSS variables (`--edge-depends`, `--edge-used`, `--edge-idle`) that swap under `html.dark`. Light values stay today’s hex (`#AC3400`, `#FC0867`, `#BDC9C6`). Dark values are `dark-secondary`, `dark-primary`, `dark-outline-variant`. `skills-map.js` reads computed values (or classes that use the variables). Inline marker `fill="#…"` in `index.html` goes away.
- English only. No extra npm dependency. Vanilla JS. `darkMode` remains `'class'`.

## Testing Decisions

- Resolve helper: `system` + prefersDark true → `dark`; `system` + false → `light`; explicit `light` / `dark` ignore the media flag; garbage preference → `system`. Prior art pattern: a small Node-importable module next to chrome, tested like `skills-map-model.test.ts`.
- HTTP: `assertChrome` still forbids `<select>`. All three pages include `appearance-cycle`, the head script (storage key or `prefers-color-scheme` landmark), and `sun.svg` / `moon.svg` / `device-desktop.svg` served with SVG MIME.
- Do not pixel-test palettes. Do not assert `localStorage` from Node HTTP tests.

## Out of Scope

- Per-project appearance. A server-side theme. Meta `theme-color` beyond a single optional tag if cheap.
- Rewriting Tabler path data or shipping `*-dark.svg` duplicates.
- Syntax highlighting themes inside markdown previews.
- Changing ratings storage or vote UX.

## Further Notes

- Stitch dark screens are static `bg-dark-*` mocks with no toggle and a project `<select>`. Studio keeps no select; the control is new chrome.
- Active nav in dark uses `primary` fill `#FF8AB4` and `on-primary` `#6B0030`. Icons on that chip must stay dark. A global invert on all `.studio-icon` is wrong.
- `palette.svg` already ships; it is not the appearance control (sun / moon / device).

## Comments

- 2026-12-21: Shipped. Issues 01–04 are done. Control is the header cycle button.
