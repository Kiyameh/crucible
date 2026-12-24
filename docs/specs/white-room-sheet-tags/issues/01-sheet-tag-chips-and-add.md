Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Render assigned skill tags as a wrapping chip row above scores, with **+ Add tag** creating/assigning via the tags API.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#5, #12–#18, #20–#25
- **Relevant Decisions:** chips = this skill’s `tagIds`; skip unknown ids; inline add; `createTag` only when label is new; empty submit cancels; no catalog browser.

## Scope & Target Modules

- `packages/white-room/tree/index.html`
- `packages/white-room/tree/skills-map.js`
- Join helper in `skills-map-model.mjs` or `memory-join.mjs`
- `packages/white-room/src/studio/skills-map-model.test.ts`
- `packages/white-room/src/studio/serve.test.ts` landmarks
- Requires `white-room-memory-tags` HTTP and `white-room-sheet-scores` score row (place chips above it).
- Do not implement split search/trash in this ticket if it keeps the slice small—prefer including remove in issue 02. This ticket: list + add only.

## Acceptance Criteria

- [ ] Selected skill shows chips for assigned labels in `tagIds` order above the score line.
- [ ] **+ Add tag** is the last chip; wrap uses flex wrap.
- [ ] Unknown `tagId`s are not rendered.
- [ ] Add field: empty/Escape/close cancels; new label `createTag` then `addTag`; existing project label only `addTag`.
- [ ] Map cards have no tag chips. Rules/Docs unchanged.
- [ ] Join helper tested in Node.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Fetch `/api/memory/tags` with skill memory if the page does not already.
- Prior art: memory join + score line placement from sheet-scores.

## Comments

- 2026-12-24: Sliced from spec. List + add.
