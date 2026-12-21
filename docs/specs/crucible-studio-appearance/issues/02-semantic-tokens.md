Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Point Studio chrome and panel markup at semantic color tokens driven by CSS variables on `:root` vs `html.dark`, using the hex maps already in `tailwind.config.js`.

## Context & Spec Reference

- **Satisfies User Stories:** #10, #16
- **Relevant Decisions:** semantic names (`surface`, `on-surface`, `primary`, `on-primary`, containers, outline, rating); light on `:root`; dark on `html.dark`; no leftover chrome on `bg-light-*` / `text-light-*`.

## Scope & Target Modules

- `template/.crucible/chrome.css` (CSS variables)
- `template/.crucible/tailwind.config.js` (semantic keys → `var(--color-…)`)
- `template/.crucible/index.html`, `rules.html`, `docs.html`
- Generated class strings in `skills-map.js`, `rules-viewer.js`, `docs-viewer.js`
- Do not build the appearance buttons (issue 03). Do not change icon element type (issue 04) except classes that must follow tokens.

## Acceptance Criteria

- [x] `:root` defines the light palette; `html.dark` defines the dark palette from the existing config hexes.
- [x] Page chrome and panel classes use semantic token names, not `light-*` / `dark-*` prefixes.
- [x] With no `dark` class, Skills/Rules/Docs still look like today’s light Studio.
- [x] Adding `dark` on `html` swaps surfaces without a second copy of the DOM.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Tailwind Play `darkMode: 'class'` stays. Variables are the swap mechanism so markup stays one set of classes.
- HTTP tests need not assert hex values. A landmark such as `bg-surface` (or the chosen semantic name) on `body` is enough if you add one.
- Depends on issue 01 so `html.dark` is a real switch.

## Comments

- 2026-12-21: Implemented.
