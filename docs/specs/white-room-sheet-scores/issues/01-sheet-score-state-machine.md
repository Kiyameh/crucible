Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Replace the skill sheet rating chrome with rest / rate / saved / error states and the new copy, without changing PATCH wiring yet if the old Confirm path still writes.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#4, #9–#12, #16–#22
- **Relevant Decisions:** exclusive states; one line; hearts only in rate; cards unchanged; landmarks replace Confirm/Cancel/Remove last.

## Scope & Target Modules

- `packages/white-room/tree/index.html`
- `packages/white-room/tree/skills-map-model.mjs` (pure state helper)
- `packages/white-room/src/studio/skills-map-model.test.ts`
- `packages/white-room/src/studio/serve.test.ts` HTML landmarks
- `packages/white-room/tree/skills-map.js` enough to render states (may still PATCH via a stubbed or existing path)
- Do not add tag chips. Do not change Rules/Docs.

## Acceptance Criteria

- [ ] Sheet rest shows rating heart, mean one decimal, `(count)`, and **I've used it!**
- [ ] Unrated rest uses em dash and `(0)`.
- [ ] I've used it! enters rate: **Rate it:** and five hearts; rest stats/button hidden.
- [ ] Close sheet or change selected skill returns rest.
- [ ] Confirm, Cancel, and Remove last controls and ids are gone from `/`.
- [ ] Map cards still show mean · count without I've used it!
- [ ] Acknowledge can still appear on the sheet.
- [ ] Pure tests cover rest → rate → saved/error → rest (close).
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Prior art: `serve.test.ts` `tt-confirm-btn` assertion must flip to the new landmarks.
- Saved/error can be render-only in this ticket if issue 02 owns PATCH; then the helper still accepts those states.

## Comments

- 2026-12-24: Sliced from spec. Chrome + state table.
