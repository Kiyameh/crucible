Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Skills page fetches `/api/memory/skills` on load and source switch, joins by locator, and acknowledges stale skills.

## Context & Spec Reference

- **Satisfies User Stories:** #1, #3–#7, #9–#12 (Skills)
- **Relevant Decisions:** loading and error visible; no `fields` UI; Acknowledge only when `stale && !orphan`; ratings stay in `localStorage`.

## Scope & Target Modules

- `packages/white-room/tree/skills-map.js`, `index.html` if landmarks are needed
- Join helper in a model module testable from Node (`skills-map-model.mjs` or sibling)
- `packages/white-room/src/studio/skills-map-model.test.ts`
- Do not change Rules or Docs pages in this ticket.

## Acceptance Criteria

- [ ] Skills load triggers `GET /api/memory/skills` in addition to inventory.
- [ ] Source switch refetches memory with inventory.
- [ ] Join matches `skill.path` to `record.locator`.
- [ ] Memory in flight and memory failure are visible; inventory still renders on memory failure.
- [ ] Acknowledge appears only for a selected stale non-orphan skill and PATCHes `{ id }`.
- [ ] No `fields` editor.
- [ ] Automated tests pass for join helpers.

## Implementation & Testing Notes

- Prior art: `skills-map-model.test.ts`; sheet Confirm pattern for a single pending action.
- Serve HTML landmark for Acknowledge is optional but useful.

## Comments
