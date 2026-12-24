Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Split a tag chip into search (`?search=<label>`) and trash (`removeTag`), one split at a time.

## Context & Spec Reference

- **Satisfies User Stories:** #6–#11, #16, #19
- **Relevant Decisions:** lupa does not filter the map; trash is `removeTag` not `deleteTag`; sheet click unsplits; close unsplits.

## Scope & Target Modules

- `packages/white-room/tree/skills-map.js`
- Optional URL helper in a model module + unit test
- Depends on issue 01 chips.
- Do not implement `buildMapView` reading `search` params.

## Acceptance Criteria

- [x] Clicking a chip splits it; another chip or sheet click outside unsplits the first.
- [x] Left control sets `search` query param to the tag label on the current path (other params preserved).
- [x] Map visible skills do not change because of that param in this ticket.
- [x] Right control PATCHes `removeTag` and drops the chip on success; catalog row remains.
- [x] Failed remove shows sheet error; chip stays.
- [x] Closing the sheet unsplits without PATCH.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Unit-test a `withSearchParam(url, label)` helper. Prior art: serve HTML not required to click chips.

## Comments

- 2026-12-24: Sliced from spec. Split + URL contract; filter later.
- 2026-12-24: Split search uses `replaceState` + `withSearchParam`; trash is `removeTag` only.
