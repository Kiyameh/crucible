---
title: "Serve"
description: "node .crucible/serve.mjs on 127.0.0.1:4320. Port in use fails."
sidebar:
  order: 3
---

The server is not the npm bin. Start the copied file:

```bash
node .crucible/serve.mjs
node .crucible/serve.mjs --port 4500
node .crucible/serve.mjs --target /path/to/project
```

Fixed bind: `127.0.0.1`. There is no host flag. Default port: `4320`.

Log: `Crucible http://127.0.0.1:4320`.

## Port

Order:

1. `--port`
2. `CRUCIBLE_STUDIO_PORT` (if `--port` is missing)
3. `4320`

The variable name is historical. The product is White Room. See [Troubleshooting](/white-room/troubleshooting).

Invalid port (not an integer, `<1`, `>65535`) aborts: `Invalid --port port:` or `Invalid CRUCIBLE_STUDIO_PORT port:`.

## Port in use

If the port is in use, the process fails:

`Port 4320 is already in use`

It does not jump to another port. Free the port or pass `--port`.

## `--target`

`--target` is the project root (where the harness or the tree to inspect lives). Without the flag, the server uses the parent of `.crucible/`.

`--target` without a value aborts: `Missing --target value`.

Runtime: Node 20 builtins plus `tree/vendor/zod.mjs`. The consumer does not install extra deps to serve.

Next: [Sources](/white-room/sources) · [Install](/white-room/install)
