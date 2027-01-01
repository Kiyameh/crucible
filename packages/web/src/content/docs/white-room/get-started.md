---
title: "White Room"
description: "Dashboard in .crucible/. Inspects disk. Does not install the harness."
sidebar:
  order: 1
---

White Room copies a static dashboard to `<project>/.crucible/`. It inspects skills, rules, and docs on disk. It does not install the harness. The install command does not start the server.

Package: `@kiyameh/crucible-white-room`. Bin: `crucible-white-room`. Node `>=20`. MIT.

The UI chrome says **Crucible**. The product it installs is White Room.

Landing: [White Room](/white-room/)

## Versus the CLI and the Harness

| Product | Writes | Does not write |
| --- | --- | --- |
| [Crucible CLI](/cli/get-started) | skills, rules, docs, lockfile | `.crucible/` |
| [Harness](/harness/get-started) | nothing on the consumer | — |
| White Room | `.crucible/` + `config.json` + `memory/` | skills, rules, docs, lockfile |

It works without a harness. The inventory comes back empty. An existing lockfile, even with a different `agentTarget`, does not abort.

## Startup

```bash
npx --yes @kiyameh/crucible-white-room --agent cursor
node .crucible/serve.mjs
```

The server listens on `127.0.0.1:4320`. Log: `Crucible http://127.0.0.1:4320`.

Sources: host, user, linked. One active inventory. There is no merge. See [Sources](/white-room/sources).

Next: [Install](/white-room/install) · [Serve](/white-room/serve)
