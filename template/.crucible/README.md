# Harness Studio

This folder is Harness Studio. The Crucible CLI copies it into a project and replaces the entire directory on each Studio install. Reinstall with `--studio` (or accept the Studio prompt) to update it.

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

- `GET /` — Skills chrome (placeholder main)
- `GET /rules.html` — Rules chrome
- `GET /docs.html` — Docs chrome
- `GET /api/project` — `{ "name" }` from package.json or the project folder basename
- `GET /api/inventory` — installed harness inventory
- `GET /api/file?path=` — raw file under `.cursor/skills`, `.cursor/rules`, or `docs/` (other paths are forbidden)
