Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Add `dependencies.json` envelope (Zod + FS kind) and scaffold it on install without changing skill records.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#4, #16, #17, #24, #25, #30, #31
- **Relevant Decisions:** `version: 1`; UUID + `projectId` + `fromId` + `toId`; no `dependsOnIds` on skills; rules without edge fields; preserve whole `memory/`.

## Scope & Target Modules

- `packages/white-room/tree/memory-envelope.mjs`
- `packages/white-room/tree/fs-metadata-repository.mjs`
- `packages/white-room/src/install-white-room.ts`
- Tests: `packages/white-room/src/memory/sync-artifact-memory.test.ts`, `packages/white-room/src/install-white-room.test.ts`
- Requires `white-room-memory-categories` (skill records already have `scores`, `tagIds`, `categoryId`).
- Do not add HTTP routes, inventory `dependencies` removal, or map join in this ticket.

## Acceptance Criteria

- [x] First install writes `.crucible/memory/dependencies.json` with `{ version: 1, records: {} }` when missing.
- [x] Second install keeps existing `dependencies.json` records.
- [x] Skill mint still writes `scores: []`, `tagIds: []`, `categoryId: null` and has no dependency field.
- [x] Locator match and unique-hash rebind do not require or write the dependencies envelope.
- [x] Rule records with `fromId` / `toId` fail parse; file bytes unchanged.
- [x] Invalid dependencies JSON throws; file bytes unchanged.
- [x] Dependency record key must equal `id` (UUID); `fromId` and `toId` must be UUIDs.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: categories envelope + install scaffold. Adapter kind `dependencies` → `dependencies.json`. Schema is **not** the tag/category label record. No inventory sync of dependencies.

## Comments

- 2026-12-24: Sliced from spec. Disk/schema/install only.
- 2026-12-24: Envelope kind `dependencies`, install scaffold, and fail-closed schema landed. Skill records unchanged.
