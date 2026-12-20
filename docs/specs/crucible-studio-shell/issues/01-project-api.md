Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Expose the project label used by the chrome as `GET /api/project`.

## Context & Spec Reference

- **Satisfies User Stories:** #7, #8, #17
- **Relevant Decisions:** `{ "name" }` from package.json name or basename; invalid JSON falls back.

## Scope & Target Modules

- `template/.crucible/serve.mjs` and `cli/src/studio/serve.test.ts`.
- Do not add HTML chrome in this ticket.

## Acceptance Criteria

- [ ] Package with a string `name` returns that name.
- [ ] Missing package.json returns the project directory basename.
- [ ] Invalid package.json returns the basename, not 500.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Public seam: HTTP GET. Temp dirs. GET-only already enforced.

## Comments

- 2026-12-20: Implemented.
