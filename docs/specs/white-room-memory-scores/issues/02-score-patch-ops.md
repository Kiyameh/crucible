Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Expose `appendScore` and `removeLastScore` on `PATCH /api/memory/skills`, include `scores` on skill DTOs, and keep rules PATCH acknowledge-only.

## Context & Spec Reference

- **Satisfies User Stories:** #13–#16, #18, #21, #23, #28
- **Relevant Decisions:** sync then op; `{ id }` acknowledge; 400/404/409 matrix; stale allowed; orphan and empty remove-last 409; no mean on disk.

## Scope & Target Modules

- `packages/white-room/tree/memory-http.mjs`
- `packages/white-room/tree/serve.mjs` if PATCH dispatch lives there
- `packages/white-room/src/studio/serve.test.ts`
- Depends on issue 01 envelope.
- Do not change Skills/Rules page scripts in this ticket.

## Acceptance Criteria

- [ ] Skill GET DTO includes `scores` matching disk.
- [ ] `PATCH` `{ id, op: "appendScore", value: 1..5 }` appends, sets `authorId` `"local"` and `updatedAt`, returns the list.
- [ ] `appendScore` with missing/non-integer/`value` outside 1–5, unknown `op`, or extra fields → 400, file unchanged.
- [ ] `removeLastScore` pops the last integer; on `[]` → 409, file unchanged.
- [ ] Orphan id for append or remove-last → 409. Unknown id → 404.
- [ ] `{ id }` and `{ id, op: "acknowledge" }` still acknowledge non-orphans.
- [ ] `PATCH /api/memory/rules` with `appendScore` or `removeLastScore` → 400.
- [ ] Stale skill (bytes changed, not acknowledged) can still append.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Prior art: `serve.test.ts` memory PATCH cases. Assert disk `scores` not a derived mean.

## Comments

- 2026-12-24: Sliced from spec. HTTP only.
- 2026-12-24: Done. Skill GET DTO includes `scores`; PATCH append/remove-last; rules score ops 400.
