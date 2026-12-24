Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Require `scores: number[]` on skill memory records (mint `[]`), keep rules without `scores`, and fail closed on invalid lists.

## Context & Spec Reference

- **Satisfies User Stories:** #11, #12, #17, #19, #20
- **Relevant Decisions:** envelope `version` stays `1`; skill Zod requires `scores` of integers 1–5; rules strict without the key; locator match/rebind preserve `scores`.

## Scope & Target Modules

- `packages/white-room/tree/memory-envelope.mjs`
- `packages/white-room/tree/sync-artifact-memory.mjs`
- `packages/white-room/src/memory/sync-artifact-memory.test.ts`
- Fixture envelopes in memory/serve/install tests that mint or parse skill records.
- Do not add PATCH ops or Skills page changes in this ticket.

## Acceptance Criteria

- [ ] Skill mint writes `scores: []` and `version: 1`.
- [ ] Locator match (byte edit) keeps `id`, `contentHash`, and `scores`.
- [ ] Unique-hash rebind keeps `id` and `scores`, updates `locator`.
- [ ] Rule mint has no `scores` property; a rules file with `scores` on a record fails parse and leaves bytes unchanged.
- [ ] Skill `scores` with 0, 6, a float, or a non-array fails parse; file bytes unchanged.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Prior art: `sync-artifact-memory.test.ts`. Update existing skill-record fixtures to include `scores: []`.
- Empty envelope `{ version: 1, records: {} }` stays valid for both files.

## Comments

- 2026-12-24: Sliced from spec. Schema/sync only.
- 2026-12-24: Done. Skill mint writes `scores: []`; rules stay identity-only; invalid lists fail closed.
