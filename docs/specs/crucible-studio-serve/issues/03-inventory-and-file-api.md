Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Expose inventory JSON and raw allowed harness files over HTTP with traversal blocked.

## Context & Spec Reference

- **Satisfies User Stories:** #10–#14
- **Relevant Decisions:** `GET /api/inventory`; `GET /api/file?path=`; allow only `.cursor/skills`, `.cursor/rules`, `docs`; 403 vs 404.

## Scope & Target Modules

- Handlers in `template/.crucible/serve.mjs` using `readInventory` from the sibling ESM module.
- HTTP tests against a temp project + `startStudioServer`.
- Do not add Stitch UI.

## Acceptance Criteria

- [ ] `GET /api/inventory` JSON equals `readInventory(projectRoot)` for the injected target.
- [ ] Allowed existing file returns 200 and the file bytes as text.
- [ ] `../`, absolute, and project-root files outside the three trees return 403.
- [ ] Allowed but missing file returns 404.
- [ ] Missing `path` query is not treated as a successful read (4xx).
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Fixture: a `SKILL.md` under `.cursor/skills`, a rule, a doc, and a secret file at project `.env` or `secret.txt`.
- Encode `path` as a query parameter. Do not follow symlinks out of the project if easy to avoid; still reject resolved paths that leave the root.

## Comments

- 2026-12-20: `/api/inventory` and `/api/file` with 403/404.
