Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Rules page fetches `/api/memory/rules` on load and source switch, joins by path, and acknowledges stale rules.

## Context & Spec Reference

- **Satisfies User Stories:** #2–#6, #8–#10, #12 (Rules)
- **Relevant Decisions:** same loading/error and Acknowledge rules as Skills; Docs does not call memory.

## Scope & Target Modules

- `packages/white-room/tree/rules-viewer.js`, `rules.html` if landmarks are needed
- Join helper in `rules-viewer-model.mjs` (or sibling) + `rules-viewer-model.test.ts`
- Do not change the Skills map except shared chrome if already present.
- Do not fetch memory from `docs.html`.

## Acceptance Criteria

- [x] Rules load triggers `GET /api/memory/rules`.
- [x] Source switch refetches memory with inventory.
- [x] Join matches `rule.path` to `record.locator`.
- [x] Memory loading and error are visible; the rules list still renders on memory failure.
- [x] Acknowledge on the inspector for stale non-orphan rules PATCHes `{ id }`.
- [x] Docs page does not call `/api/memory/*`.
- [x] Automated tests pass for join helpers.

## Implementation & Testing Notes

- Prior art: `rules-viewer-model.test.ts`; Skills ticket 01 for Acknowledge UX.

## Comments

- 2026-12-24: Rules GET `/api/memory/rules` on load and source switch; join by locator; Docs does not call memory APIs.
