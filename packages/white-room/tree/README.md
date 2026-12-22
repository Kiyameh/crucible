# Crucible

This folder is Crucible. White Room installs it at `<project>/.crucible/` and replaces the entire directory on each reinstall. Crucible CLI does not copy this folder.

## Start

From the project root (the directory that contains `.crucible/`):

```
node .crucible/serve.mjs
```

The server binds `127.0.0.1` only. Default port is `4320`.

```
node .crucible/serve.mjs --port 4500
node .crucible/serve.mjs --target /path/to/project
```

`--port` wins over `CRUCIBLE_STUDIO_PORT`. If the port is already taken, the process exits with an error; it does not pick another port.

`--target` sets the harness project root. Without it, the project is the parent of this folder.

## HTTP

- `GET /` — Skills chrome
- `GET /rules.html` — Rules chrome
- `GET /docs.html` — Docs chrome
- `GET /settings.html` — layout overlay editor
- `GET /api/project` — `{ "name" }` from package.json or the project folder basename
- `GET /api/projects` — `{ activeProjectId, projects: [{ id, kind, label }] }` (`PATCH` `{ activeProjectId }` to switch)
- `GET /api/inventory` — inventory for the active source only
- `GET /api/config` — White Room sources and overlay (`PUT`/`PATCH` to save)
- `GET /api/file?path=` — raw file under the active source's skills, rules, and docs roots (other paths are forbidden)
