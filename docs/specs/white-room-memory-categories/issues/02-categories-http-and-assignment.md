Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Serve `GET`/`PATCH /api/memory/categories` and skill `setCategory`/`clearCategory`, including uniqueness, isolation, and delete-to-null.

## Context & Spec Reference

- **Satisfies User Stories:** #4–#14, #19–#21, #33, #34
- **Relevant Decisions:** GET categories does not skill-sync; duplicate label 409; delete nulls `categoryId` for that `projectId`; set/clear idempotent; orphan 409.

## Scope & Target Modules

- `packages/white-room/tree/serve.mjs`
- `packages/white-room/tree/memory-http.mjs` (or sibling)
- `packages/white-room/src/studio/serve.test.ts`
- Depends on issue 01.
- Do not change `readInventory` or Skills page join in this ticket. No category editor chrome.

## Acceptance Criteria

- [ ] `GET /api/memory/categories` returns active-`projectId` categories sorted by `label`; omits other projects; does not mint skills.
- [ ] `createCategory` trims label, mints UUID, 400 on empty, 409 on case-insensitive duplicate in that project.
- [ ] `updateCategory` renames; 404 unknown/wrong project; 409 duplicate; 400 empty.
- [ ] `deleteCategory` removes the row and sets matching skill `categoryId` to `null` for that `projectId` only; 404 unknown/wrong project.
- [ ] Switching `activeProjectId` does not rewrite the other project’s category records.
- [ ] `setCategory` / `clearCategory` on `/api/memory/skills`: 404 skill or category (wrong project counts as missing category); 409 orphan; idempotent 200.
- [ ] Score, acknowledge, and tag ops still work. Rules PATCH with category ops → 400.
- [ ] `GET /memory/categories.json` → 403. Invalid envelope → 500, no write.
- [ ] Unknown method on `/api/memory/categories` → 405 with `Allow: GET, PATCH`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Prior art: tags HTTP issue. Two overlay projects for isolation and cascade-to-null.

## Comments

- 2026-12-24: Sliced from spec. HTTP only.
