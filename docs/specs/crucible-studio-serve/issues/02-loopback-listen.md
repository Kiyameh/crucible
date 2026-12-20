Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Start a loopback HTTP server with a documented port policy that fails when the port is taken.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#9, #18, #20
- **Relevant Decisions:** host is always 127.0.0.1; default 4320; `--port` wins over `CRUCIBLE_STUDIO_PORT`; occupied = error; project root = parent of Studio dir unless `--target` / injected root.

## Scope & Target Modules

- Add `template/.crucible/serve.mjs` exporting `parseServeArgs` and `startStudioServer`.
- Tests in `cli/` that import those exports (public seams).
- Do not implement `/api/file` or static HTML yet beyond a trivial listener that can be fetched (200 on `/` may be empty/placeholder).
- Do not change the install CLI.

## Acceptance Criteria

- [ ] `startStudioServer` listens on `127.0.0.1` only.
- [ ] `parseServeArgs`: default port 4320; `--port` set; env used when flag absent; flag wins over env.
- [ ] Invalid port values fail before listen.
- [ ] Binding an in-use loopback port fails with a message that includes the port.
- [ ] Injected `--target` / `projectRoot` is recorded for later handlers (assert via inventory in issue 03 if easier; this ticket may assert listen + close only).
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Use `127.0.0.1:0` for tests that do not assert 4320.
- Occupied: `net.createServer().listen({ host: "127.0.0.1", port })` then call `startStudioServer`.
- Close both servers in `finally`.

## Comments

- 2026-12-20: Loopback listen, port policy, occupied fails.
