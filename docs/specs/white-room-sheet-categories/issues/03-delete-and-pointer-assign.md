Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Delete catalog columns with trash and assign skills via pointer drag-and-drop in manage mode.

## Context & Spec Reference

- **Satisfies User Stories:** #22–#29, #32
- **Relevant Decisions:** trash not on uncategorized; `deleteCategory` → null; pointer capture, 6px threshold, no HTML5 `draggable`; drop Add panel = cancel; `setCategory` / `clearCategory`.

## Scope & Target Modules

- `packages/white-room/tree/skills-map.js`
- Optional small hit-test helper in a model module
- Depends on issues 01–02 and memory category PATCH ops.
- Do not add keyboard reorder.

## Acceptance Criteria

- [x] Manage mode shows trash on catalog columns only; click `deleteCategory`; skills show under uncategorized.
- [x] Pointer drag after ≥6px shows a ghost; drop on catalog column `setCategory`; drop on uncategorized `clearCategory`.
- [x] Drop on Add panel, same column, or outside columns does not PATCH.
- [x] Movement under threshold is not a drag (and still does not open the sheet in manage mode).
- [x] Failed delete/assign shows visible error; layout stays on last good catalog/join.
- [x] No `draggable` attributes on skill cards.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Hit-test category `article`s with `elementFromPoint` at pointerup. One in-flight PATCH.
- Unit-test threshold helper if extracted; do not add Playwright.

## Comments

- 2026-12-24: Sliced from spec. Delete + pointer assign.
- 2026-12-24: Implemented. Pointer capture after 6px; dropAssignOp is the assign seam.
