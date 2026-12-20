Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Serve the installed dashboard on loopback with a graph endpoint and static files.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#9
- **Relevant Decisions:** loopback bind, lockfile gate, default port, graph JSON, no automatic browser.

## Scope & Target Modules

- Create `app/src/serve/`.
- Wire `serve` in the dashboard CLI.
- Copy UI files as part of the installable build if not already copied.
- Do not implement map layout beyond a placeholder page if the map feature is not landed yet. Prefer landing after the map files exist.

## Acceptance Criteria

- [ ] Serve without lockfile and without force exits 1.
- [ ] Serve with lockfile listens on 127.0.0.1 and prints the URL.
- [ ] `GET /api/graph` returns 200 JSON for a valid fixture.
- [ ] Graph build failure returns 500.
- [ ] `--force` starts without a lockfile.
- [ ] Occupied port exits with an error.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- `--target` is the project root.
- Catalog path resolves next to the running package, not from the project.
