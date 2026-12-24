Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Serve `GET`/`PATCH /api/memory/tags` and skill `addTag`/`removeTag`, including uniqueness, isolation, and delete cascade.

## Context & Spec Reference

- **Satisfies User Stories:** #4–#15, #18–#20, #27, #28
- **Relevant Decisions:** GET tags does not skill-sync; duplicate label 409; cascade only same `projectId`; assignment idempotent; orphan 409; static `memory/` already 403.

## Scope & Target Modules

- `packages/white-room/tree/serve.mjs`
- `packages/white-room/tree/memory-http.mjs` (or sibling tags HTTP module)
- `packages/white-room/src/studio/serve.test.ts`
- Depends on issue 01.
- Do not add tag picker chrome to `skills-map.js` / `index.html`.

## Acceptance Criteria

- [x] `GET /api/memory/tags` returns active-`projectId` tags sorted by `label`; omits other projects; does not mint skills.
- [x] `createTag` trims label, mints UUID, 400 on empty, 409 on case-insensitive duplicate in that project.
- [x] `updateTag` renames; 404 unknown/wrong project; 409 duplicate; 400 empty.
- [x] `deleteTag` removes the tag and strips `tagId` from skill `tagIds` of that `projectId` only; 404 unknown/wrong project.
- [x] Switching `activeProjectId` does not rewrite the other project’s tag records.
- [x] `addTag` / `removeTag` on `/api/memory/skills`: 404 skill or tag (wrong project counts as missing tag); 409 orphan; add/remove idempotent 200.
- [x] Score/acknowledge ops still work. Rules PATCH with tag ops → 400.
- [x] `GET /memory/tags.json` → 403. Invalid tags envelope → 500, no write.
- [x] Unknown method on `/api/memory/tags` → 405 with `Allow: GET, PATCH`.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: `serve.test.ts` memory isolation (host vs user). Use two overlay projects for catalog isolation and cascade.
- `removeTag` of an id not in `tagIds` is 200 even if the catalog row is already gone.

## Comments

- 2026-12-24: Sliced from spec. HTTP contract; UI deferred.
- 2026-12-24: Implemented GET/PATCH tags and skill addTag/removeTag. No picker chrome.
