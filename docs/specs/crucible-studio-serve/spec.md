Status: draft

## Problem Statement

A project that opted into Harness Studio has a `.crucible/` folder but no way to look at the installed harness over HTTP. Inventory already exists as a disk reader. Without a loopback server, later UI cannot load JSON or raw skill/rule/doc files, and opening the folder as `file://` cannot list directories safely.

## Solution

A Node HTTP server shipped inside `.crucible/` binds only to loopback, serves that folder’s static files, serializes the parent project’s inventory, and returns allowed harness files as raw text. The installer is not the server process. Occupied ports fail instead of hopping.

## User Stories

1. As a project owner, I want to start Studio with `node .crucible/serve.mjs` from the project, so that I do not need the installer CLI running.
2. As a project owner, I want the server to listen only on loopback, so that the dashboard is not exposed on the LAN.
3. As a project owner, I want a documented default port, so that the URL is predictable.
4. As a project owner, I want `--port` to choose the listen port, so that I can avoid a conflict I already know about.
5. As a project owner, I want `CRUCIBLE_STUDIO_PORT` when I did not pass `--port`, so that a shell profile can set a habit without flags.
6. As a project owner, I want `--port` to win over the env var, so that a one-off override is obvious.
7. As a project owner, I want a clear non-zero failure when the port is already taken, so that I am not silently sent to another port.
8. As a project owner, I want the harness root to be the directory that contains `.crucible/`, so that starting the script does not depend on my cwd.
9. As a developer writing tests, I want `--target` (or an injected project root) to point at a fixture, so that the server does not scan the Crucible repo by accident.
10. As the Studio UI, I want `GET /api/inventory` to return the disk inventory as JSON, so that I do not scan disk in the browser.
11. As the Studio UI, I want that JSON to be the same model the inventory reader already defined, so that later panels do not invent fields.
12. As the Studio UI, I want `GET /api/file?path=` for a relative skill, rule, or docs path, so that a viewer can load the real file.
13. As a project owner, I want paths that escape the project or leave the allowed trees to be rejected, so that the server cannot read `.env` or files above the repo.
14. As the Studio UI, I want a missing allowed path to be 404, so that I can distinguish “not found” from “forbidden.”
15. As a project owner, I want static files from `.crucible/` itself, so that a later chrome can be plain HTML.
16. As a project owner, I want a minimal page at `/` that shows the inventory JSON, so that this phase is checkable without Stitch.
17. As a project owner, I want a short README in `.crucible/` that documents start, port, env, and target, so that I can run the server without the installer help text.
18. As a developer of the installer, I want this phase not to change install CLI behavior or print a start command from the installer, so that install stdout stays as it is.
19. As a consumer project, I want the server and inventory reader to ship as dependency-free ESM inside `.crucible/`, so that `node` on Node 20 is enough.
20. As a developer of Crucible, I want tests to drive listen + HTTP without a TTY, so that bind address and traversal are asserted on a real loopback socket.
21. As a developer of Crucible, I want the previous inventory tests to keep passing against the relocated reader, so that the map source does not regress while it moves.
22. As a later UI phase, I want no Stitch chrome in this phase, so that serve stays a data and static host.

## Implementation Decisions

- Public seams: inventory read (same contract as harness-inventory), serve-argument parse, and `startStudioServer` that binds HTTP and returns a close handle. Tests fetch over HTTP; they do not assert private path helpers.
- The runtime lives in the shipped Studio tree and uses only Node 20 built-ins. The installer does not import it. The CLI inventory TypeScript module is removed in favor of that ESM reader so there is one copy.
- Bind host is always IPv4 loopback. There is no host flag.
- Default port is 4320. `--port` overrides. If `--port` is absent, `CRUCIBLE_STUDIO_PORT` overrides the default. Invalid port values fail before listen. An in-use port fails with a message that names the port; the process does not try the next port.
- Default project root is the parent of the Studio directory (the folder that contains the serve entry). `--target` overrides that root. Static files are served from the Studio directory, not from the project root.
- `GET /api/inventory` returns JSON from the inventory reader for the project root. Inventory read errors are 500 with a short message.
- `GET /api/file?path=` serves the file as UTF-8 text when the resolved path is a file under the project root and the relative posix path is inside `.cursor/skills`, `.cursor/rules`, or `docs` (prefix match). Absolute paths, NUL, empty path, and any resolve that leaves the project root or those prefixes are 403. A path that is allowed but missing is 404.
- Other `GET` paths serve files from the Studio directory with the same “must stay inside the studio root” rule. `/` serves the minimal inventory page.
- README in the Studio tree documents `node .crucible/serve.mjs`, `--port`, `CRUCIBLE_STUDIO_PORT`, `--target`, and the two API routes. The installer does not print those instructions.

## Testing Decisions

- Inventory tests stay on `readInventory` with temp project trees; they import the shipped ESM reader.
- Serve tests call `startStudioServer` (injected project root, studio root, port) and `fetch` loopback URLs. Use an ephemeral port when the test does not care about 4320. Occupied-port tests bind a dummy listener first.
- Cover: listen address is loopback; `--port` vs env vs default; occupied port throws; inventory JSON matches `readInventory`; allowed file 200; escaped and extra-root paths 403; missing allowed file 404; `/` is HTML; static path cannot escape the studio root.
- Do not spawn a TTY, bind `0.0.0.0`, or start the installer.
- Prior art: `node:test` + `node:assert/strict` + temp dirs as in the inventory tests.

## Out of Scope

- Stitch chrome, three panel routes, markdown rendering, votes.
- Binding any non-loopback address.
- Auto-incrementing ports.
- Printing start instructions from the install CLI.
- Mutating the harness.
- npm dependencies inside Studio.
- Serving `crucible-lock.json` as a raw file (inventory JSON already includes lockfile-derived fields).

## Further Notes

- Seam for data: `readInventory(projectRoot)`. Seam for HTTP: listening server + fetch. Argument parse is a third seam so port/env rules do not require a bind.
- Trade-off: failing on EADDRINUSE is stricter than Vite-style next-port; it keeps the documented URL honest.
- Trade-off: project root from the serve file location, not cwd, so `node /abs/.crucible/serve.mjs` still inventories the right tree.
