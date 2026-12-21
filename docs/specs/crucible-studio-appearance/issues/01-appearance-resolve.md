Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Ship a Node-importable resolver for `system | light | dark` and the blocking apply path on `html`, without the sidebar control yet.

## Context & Spec Reference

- **Satisfies User Stories:** #2, #4 (resolve rules), #5 (head script present), #14, #15, #19
- **Relevant Decisions:** storage key `harness_studio_appearance`; class `dark` on `document.documentElement`; invalid value → `system`; default `system`.

## Scope & Target Modules

- New small module under `template/.crucible/` (e.g. `appearance.mjs`) exporting `normalizePreference` and `resolveTheme(preference, prefersDark)`
- `cli/src/studio/appearance.test.ts` (or adjacent name)
- Blocking `<head>` script on `index.html`, `rules.html`, `docs.html` that reads storage + `matchMedia` and toggles `html.dark`
- `chrome.js` may call the same apply on load (control wiring is issue 03)
- Do not remap `light-*` classes, icons, or graph colors in this ticket.

## Acceptance Criteria

- [x] `resolveTheme('system', true)` is `dark`; `resolveTheme('system', false)` is `light`.
- [x] `resolveTheme('light', true)` is `light`; `resolveTheme('dark', false)` is `dark`.
- [x] `normalizePreference` maps missing/garbage to `system`; passes through the three literals.
- [x] Each of the three pages includes a blocking head script that mentions `harness_studio_appearance` and `prefers-color-scheme`.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Keep the resolver free of `window` so Node tests import it.
- Head script may inline the same three-line logic; do not add a Settings UI.
- Prior art: `cli/src/studio/skills-map-model.test.ts`, `serve.test.ts` HTML landmarks.

## Comments

- 2026-12-21: Implemented.
