Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Expose `GET`/`PATCH` `/api/memory/skills` and `/api/memory/rules`, return DTO `stale`/`orphan`, and forbid static `/memory/*`.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#12
- **Relevant Decisions:** GET syncs active `projectId` only; PATCH `{ id }` acknowledge; 404 / 409 / 500; DTO is not the disk envelope; `GET /api/inventory` stays a non-writer of memory.

## Scope & Target Modules

- `packages/white-room/tree/serve.mjs`
- `packages/white-room/src/studio/serve.test.ts`
- Uses `MetadataRepository` from `white-room-memory-store`.
- Do not change Skills/Rules page scripts in this ticket.

## Acceptance Criteria

- [ ] `GET /api/memory/skills` mints records and returns DTO rows for the active project, including orphans, sorted by `locator`.
- [ ] `GET /api/memory/rules` does the same for rules.
- [ ] After a byte change, GET reports `stale: true` and the file `contentHash` is unchanged.
- [ ] `PATCH` with `{ "id" }` on a non-orphan sets `contentHash` to the live hash and returns `stale: false`.
- [ ] Unknown `id` → 404. Orphan `id` → 409. Invalid body → 400. Invalid envelope → 500 with file unchanged.
- [ ] `GET /memory/skills.json` and `GET /memory/rules.json` → 403.
- [ ] `GET /api/inventory` does not create memory files.
- [ ] GET while another `activeProjectId` is selected does not rewrite host records.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Prior art: `serve.test.ts` config/inventory cases. Use temp host (and a second project in config for the isolation case).

## Comments
