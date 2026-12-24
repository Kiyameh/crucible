Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Wire rate hearts to `appendScore`, Saved Undo to `removeLastScore`, and failed PATCH to a two-second error then rest.

## Context & Spec Reference

- **Satisfies User Stories:** #5–#8, #13–#15, #25
- **Relevant Decisions:** immediate PATCH; one in-flight; close drops Undo; 2000ms error; disable while memory loading / orphan.

## Scope & Target Modules

- `packages/white-room/tree/skills-map.js`
- Depends on issue 01 markup/states and `white-room-memory-scores` HTTP.
- Do not add tags. Do not change card click rating.

## Acceptance Criteria

- [x] Heart click PATCHes `{ id, op: "appendScore", value: 1..5 }` and on 200 enters saved with updated mean/count.
- [x] Undo PATCHes `removeLastScore` and returns rest with popped list.
- [x] Failed append/undo shows error copy (body or `Memory failed`) for 2000ms then rest; scores unchanged.
- [x] Second heart click ignored while PATCH in flight.
- [x] I've used it! disabled when memory loading, memory error, or no non-orphan record.
- [x] Close or select another skill from saved does not PATCH removeLast.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: Acknowledge in-flight in `skills-map.js`. Named `SCORE_ERROR_MS = 2000`.
- Node tests can cover disable rules via helper flags; do not fake timers in serve tests.

## Comments

- 2026-12-24: Sliced from spec. Persistence wiring.
- 2026-12-24: Hearts append immediately; Undo removeLastScore; 2s error flash; close drops Undo.
