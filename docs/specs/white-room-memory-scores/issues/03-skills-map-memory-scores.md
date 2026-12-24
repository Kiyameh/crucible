Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Drive Skills ratings from memory `scores` (no `localStorage` votes) and PATCH append/remove-last from Confirm.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#10, #22, #24–#27
- **Relevant Decisions:** same sheet pending UX; `scoreFor` over arrays; disable Confirm while memory loading; visible PATCH errors; Rules/Docs unchanged.

## Scope & Target Modules

- `packages/white-room/tree/skills-map.js`
- `packages/white-room/tree/skills-map-model.mjs` / `memory-join.mjs` as needed
- `packages/white-room/src/studio/skills-map-model.test.ts`
- Depends on issue 02 HTTP.
- Do not add tags UI. Do not change `rules-viewer.js` or `docs-viewer.js`.

## Acceptance Criteria

- [ ] Page script does not read or write `harness_studio_votes_v1` or `v2`.
- [ ] Card/sheet/header/Top rated use `scores` from the joined skill memory record.
- [ ] Confirm of add-pending PATCHes `{ id, op: "appendScore", value }`; Confirm of remove-pending PATCHes `{ id, op: "removeLastScore" }`.
- [ ] One in-flight score PATCH; double-click ignored.
- [ ] Score Confirm disabled while memory is loading; inventory still renders if memory GET failed.
- [ ] Failed score PATCH shows error on the sheet; list unchanged until success.
- [ ] Join/score helpers still tested in Node over `number[]`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Prior art: Acknowledge pending in `skills-map.js`; `skills-map-model.test.ts` for mean/sort.
- Empty `scores` or missing join → unrated (dash), same as empty vote list today.

## Comments

- 2026-12-24: Sliced from spec. Dashboard persistence only.
- 2026-12-24: Done. Skills map reads `scores` from memory; Confirm PATCHes append/remove-last; vote localStorage keys gone.
