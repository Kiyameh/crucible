Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Attach issue file paths to each inventory feature spec so the Docs viewer can open tickets without guessing names.

## Context & Spec Reference

- **Satisfies User Stories:** #5, #21, #22
- **Relevant Decisions:** `issues: [{ path, filename }]` on each spec; skip `_inbox` unless it has `spec.md`.

## Scope & Target Modules

- `template/.crucible/read-inventory.mjs`
- `cli/src/inventory/read-inventory.test.ts`
- Do not change HTML or the docs viewer in this ticket.

## Acceptance Criteria

- [x] A feature with `issues/01-foo.md` lists that path on the spec object.
- [x] A feature with no `issues/` directory has `issues: []`.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Extend the existing docs inventory test fixture. Sort issues by filename.

## Comments

- 2026-12-20: Implemented.
