Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Serve Studio static files, a minimal `/` page that shows inventory JSON, and README start instructions.

## Context & Spec Reference

- **Satisfies User Stories:** #15–#17, #22
- **Relevant Decisions:** statics from the Studio directory only; `/` is a checkable HTML page; README documents start/port/env/target/APIs; installer does not print start help.

## Scope & Target Modules

- `template/.crucible/index.html` (or equivalent default document) and `template/.crucible/README.md`.
- Static handler in `serve.mjs`.
- Do not implement three Stitch routes.

## Acceptance Criteria

- [ ] `GET /` returns HTML that includes or loads inventory JSON (page source or fetched `/api/inventory` is enough).
- [ ] `GET` of a file inside the Studio directory returns its contents.
- [ ] A static request that would escape the Studio directory is 403.
- [ ] README documents `node .crucible/serve.mjs`, `--port`, `CRUCIBLE_STUDIO_PORT`, `--target`, `/api/inventory`, and `/api/file`.
- [ ] Installer tests still pass (README may grow; fixtures that write their own README are unchanged).
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Point `studioRoot` at a temp copy or the real `template/.crucible` in tests.
- Keep the page ugly; this is not the chrome phase.

## Comments

- 2026-12-20: `/` + studio statics + README start/API docs.
