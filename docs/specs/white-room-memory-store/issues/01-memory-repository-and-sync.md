Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Add `MetadataRepository` with an FS adapter, Zod envelopes, and sync (mint, locator match, unique-hash rebind, keep orphans) for skills and rules.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#9, #12–#16
- **Relevant Decisions:** sidecar UUID; frozen `contentHash`; SHA-256 of skill `SKILL.md` / rule file; `projectId` + `locator`; `fields: {}`; `authorId` `"local"`; ISO UTC; `readInventory` does not write; `fs` only in the adapter.

## Scope & Target Modules

- New tree modules under `packages/white-room/tree/` (repository, adapter, Zod schema). Vendor Zod into `tree/` if the consumer runtime cannot resolve npm.
- Tests under `packages/white-room/src/` importing those modules (same pattern as `read-inventory.test.ts`).
- Do not add HTTP routes, install preserve, or page fetches in this ticket.
- Do not write harness `SKILL.md` / rules.

## Acceptance Criteria

- [ ] First sync of a skill folder mints a UUID, stores SHA-256 of `<locator>/SKILL.md`, and writes `skills.json`.
- [ ] First sync of a rule file mints a UUID and hashes that file into `rules.json`.
- [ ] Second sync with the same locator keeps `id` and `contentHash` when bytes change.
- [ ] Move to a new locator with identical bytes and one orphan at the old locator rebinds `id` and updates `locator`.
- [ ] Two new files with identical bytes mint two UUIDs.
- [ ] A locator that disappears stays in `records` (orphan).
- [ ] Invalid JSON throws and the file bytes are unchanged.
- [ ] `readInventory` does not create `.crucible/memory/`.
- [ ] Port methods are `async`. Only the adapter imports `node:fs`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Temp fixtures with non-Crucible names.
- Assert envelope `version: 1` and `fields: {}`.
- Prior art: `read-inventory.test.ts`.

## Comments

- 2026-12-24: Implemented `MetadataRepository` FS adapter, Zod envelopes, and sync (mint, locator match, unique-hash rebind, keep orphans) under `packages/white-room/tree/`.
- 2026-12-24: Review PASS. Tightened `createdAt`/`updatedAt` Zod to ISO-8601 UTC.
