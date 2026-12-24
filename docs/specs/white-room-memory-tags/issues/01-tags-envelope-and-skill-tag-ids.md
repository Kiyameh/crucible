Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Add `tags.json` envelope (Zod + FS kind), scaffold it on install, and require `tagIds: []` on skill mint.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#3, #16, #17, #21, #22, #24–#26
- **Relevant Decisions:** `version: 1`; tag UUID + `projectId` + trimmed `label`; skill `tagIds`; rules without `tagIds`; preserve whole `memory/`.

## Scope & Target Modules

- `packages/white-room/tree/memory-envelope.mjs` (or sibling tags schema)
- `packages/white-room/tree/fs-metadata-repository.mjs`
- `packages/white-room/tree/sync-artifact-memory.mjs` (skill mint/`tagIds` preserve)
- `packages/white-room/src/install-white-room.ts`
- Tests: `sync-artifact-memory.test.ts`, `install-white-room.test.ts`, envelope parse tests
- Requires `white-room-memory-scores` issue 01 on skill records (`scores` already present).
- Do not add HTTP routes or page scripts.

## Acceptance Criteria

- [x] First install writes `.crucible/memory/tags.json` with `{ version: 1, records: {} }` when missing.
- [x] Second install keeps existing `tags.json` records (same preserve path as skills/rules).
- [x] Skill mint writes `tagIds: []` and keeps `scores`.
- [x] Locator match and unique-hash rebind keep `tagIds`.
- [x] Rule records with `tagIds` fail parse; file bytes unchanged.
- [x] Invalid tags JSON throws; file bytes unchanged.
- [x] Tag record key must equal `id` (UUID).
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: install empty `skills.json`/`rules.json`; `sync-artifact-memory.test.ts` fixtures must include `tagIds: []` after this ticket.
- Adapter kind `tags` maps to `tags.json`. No inventory sync of tags.

## Comments

- 2026-12-24: Sliced from spec. Disk/schema/install only.
- 2026-12-24: Implemented tags envelope, FS kind, install scaffold, and skill `tagIds` mint/preserve.
