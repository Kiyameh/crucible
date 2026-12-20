Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Render the Rules viewer from `/api/inventory` with prototype list + inspector interaction and English Stitch chrome extras.

## Context & Spec Reference

- **Satisfies User Stories:** #7–#8, #13, #15, #17–#19, #21
- **Relevant Decisions:** sidebar files rail; legend; cards filter vs inspector on full set; TOC highlights/scrolls sections; no updated dates; no project select.

## Scope & Target Modules

- `template/.crucible/rules.html`
- `template/.crucible/rules-viewer.js`
- `template/.crucible/icons/bolt.svg` (already vendored if present)
- `cli/src/studio/serve.test.ts` Rules page assertions
- Do not change Skills map behavior or Docs placeholder copy.

## Acceptance Criteria

- [x] `/rules.html` loads inventory and paints file rail, legend, stats, search, auto chip, cards, inspector.
- [x] Placeholder “Rules viewer will appear here.” is gone.
- [x] English labels for Auto-invoked / Glob pattern / Manual / Search rules or globs / Auto-invoked only.
- [x] No project `<select>`.
- [x] HTTP test asserts those landmarks.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Interaction (scroll/highlight) follows the prototype; unit coverage stays on the model. HTTP asserts landmarks and copy.
- Default selection is the first installed rule in display order.

## Comments

- 2026-12-20: Implemented.
