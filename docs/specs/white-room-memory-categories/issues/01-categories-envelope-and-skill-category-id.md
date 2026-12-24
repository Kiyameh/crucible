Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Add `categories.json` envelope (Zod + FS kind), scaffold it on install, and require `categoryId: null` on skill mint.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#3, #15, #16, #22, #23, #29, #31, #32
- **Relevant Decisions:** `version: 1`; UUID + `projectId` + trimmed `label`; `categoryId` nullable; rules without `categoryId`; preserve whole `memory/`.

## Scope & Target Modules

- `packages/white-room/tree/memory-envelope.mjs` (or sibling categories schema)
- `packages/white-room/tree/fs-metadata-repository.mjs`
- `packages/white-room/tree/sync-artifact-memory.mjs`
- `packages/white-room/src/install-white-room.ts`
- Tests: `sync-artifact-memory.test.ts`, `install-white-room.test.ts`
- Requires `white-room-memory-tags` issue 01 on skill records (`scores`, `tagIds` already present).
- Do not add HTTP routes, inventory `category` removal, or map join in this ticket.

## Acceptance Criteria

- [x] First install writes `.crucible/memory/categories.json` with `{ version: 1, records: {} }` when missing.
- [x] Second install keeps existing `categories.json` records.
- [x] Skill mint writes `categoryId: null` and keeps `scores` / `tagIds`.
- [x] Locator match and unique-hash rebind keep `categoryId`.
- [x] Rule records with `categoryId` fail parse; file bytes unchanged.
- [x] Invalid categories JSON throws; file bytes unchanged.
- [x] Category record key must equal `id` (UUID).
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: tags envelope + install scaffold. Adapter kind `categories` → `categories.json`. No inventory sync of categories.

## Comments

- 2026-12-24: Sliced from spec. Disk/schema/install only.
- 2026-12-24: Implemented. Envelope kind `categories`, skill mint `categoryId: null`, install scaffold, preserve of `memory/`.
