Status: draft

## Problem Statement

After the dashboard is installed, the project owner still cannot open a local page or fetch the harness graph. The harness CLI must not gain a dashboard subcommand.

## Solution

The installed dashboard starts an HTTP server on loopback, serves the graph, and serves the static map. It refuses to start when the project has no harness lockfile, unless a debug flag skips that check.

## User Stories

1. As a project owner, I want to start the dashboard from the installed copy, so that I do not need the Crucible checkout.
2. As a project owner, I want the server bound to loopback only, so that the graph is not exposed on the LAN.
3. As a project owner, I want the process to print the local URL, so that I know where to open the map.
4. As a project owner, I want the server to refuse a target without a lockfile, so that serve matches the install gate.
5. As a developer, I want a force flag to skip the lockfile check, so that I can debug.
6. As a map client, I want a JSON graph endpoint, so that the page can render nodes and edges.
7. As a map client, I want the server to return an error status when the graph cannot be built, so that the page can show a failure.
8. As a project owner, I want a busy port to fail with a message, so that I can pick another port.
9. As a project owner, I want Ctrl+C to stop the server, so that the process does not linger.

## Implementation Decisions

- Serve is a subcommand of the dashboard CLI. Target defaults to the current directory and means the project root, not the dashboard folder.
- Default port is 3847. `--port` overrides it. The process does not open a browser.
- Catalog defaults to the catalog shipped with this dashboard copy. `--catalog` overrides it.
- Graph endpoint returns JSON. Static files serve the map.
- Missing lockfile without force exits 1 before listen.
- Bind address is 127.0.0.1.

## Testing Decisions

- Tests start the server on an ephemeral or high port against a fixture project. They assert bind, status codes, and the lockfile gate.
- Cases: missing lockfile, force, graph 200, missing static file 404, port in use.
- Prior art: Node HTTP tests with `fetch` against localhost.

## Out of Scope

- Map layout and interaction.
- Install copy behavior, except that serve runs from the installed tree.
- Opening a browser.

## Further Notes

- Seam: HTTP on loopback plus the serve command exit codes.
