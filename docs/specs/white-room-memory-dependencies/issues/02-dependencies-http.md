Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Serve `GET`/`PATCH /api/memory/dependencies` with create/delete, isolation, idempotent pairs, and skill-sync on PATCH only.

## Context & Spec Reference

- **Satisfies User Stories:** #5–#15, #26, #32, #34, #35
- **Relevant Decisions:** GET does not skill-sync; PATCH syncs skills then validates; duplicate `(fromId, toId)` 200 same row; self-loop 400; cycles allowed; missing/wrong project 404; orphan 409; no skill PATCH ops.

## Scope & Target Modules

- `packages/white-room/tree/serve.mjs`
- `packages/white-room/tree/memory-http.mjs`
- `packages/white-room/src/studio/serve.test.ts` (`memoryEnvelope` kind union includes `"dependencies"`)
- Depends on issue 01.
- Do not change `readInventory` or Skills page join in this ticket. No dependency editor chrome.

## Acceptance Criteria

- [x] `GET /api/memory/dependencies` returns active-`projectId` edges sorted by `fromId` then `toId`; omits other projects; does not mint skills.
- [x] `createDependency` mints UUID; 400 on invalid/missing ids or `fromId === toId`; 404 unknown/wrong-project skill; 409 if either skill is orphan.
- [x] Second `createDependency` with the same pair in that project returns 200 and the existing id with no extra row.
- [x] Cycles among distinct skills persist (A→B and B→A both 200).
- [x] `deleteDependency` removes the row; 404 unknown/wrong project.
- [x] Switching `activeProjectId` does not rewrite the other project’s dependency records.
- [x] Score, tag, category, and acknowledge ops still work. No dependency ops on `/api/memory/skills` or `/api/memory/rules`.
- [x] `GET /memory/dependencies.json` → 403. Invalid envelope → 500, no write.
- [x] Unknown method on `/api/memory/dependencies` → 405 with `Allow: GET, PATCH`.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: categories HTTP. Two overlay projects for isolation. PATCH must call the same skill sync as `GET /api/memory/skills` before looking up `fromId`/`toId`. GET must not.

## Comments

- 2026-12-24: Sliced from spec. HTTP only.
- 2026-12-24: GET/PATCH `/api/memory/dependencies` landed; GET is catalog-only, PATCH skill-syncs first.
