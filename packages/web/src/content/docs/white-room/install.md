---
title: "Install"
description: "Copies tree/ and writes config.json. Does not start the server."
sidebar:
  order: 2
---

The bin copies `tree/` to `<target>/.crucible/` and writes `config.json`. It does not `listen`.

```bash
npx --yes @kiyameh/crucible-white-room
npx --yes @kiyameh/crucible-white-room --target ./my-project --agent cursor
```

Git fallback:

```bash
npx --yes github:Kiyameh/crucible#path:packages/white-room
```

From the monorepo (`packages/white-room`):

```bash
npx tsx src/cli.ts --target <project>
```

## Flags

| Flag | Effect |
| --- | --- |
| `--target <dir>` | Destination project. Default: cwd. |
| `--agent cursor\|claude\|other` | Skips the selector and sets the host profile. |
| `-h`, `--help` | USAGE. Does not install. |

There is no `--yes`, `--port`, or skills flags.

USAGE:

```
Usage: crucible-white-room [options]

Copy the Crucible dashboard into a project's .crucible/ folder.
Reinstall replaces that folder entirely, then writes .crucible/config.json.
An existing valid config is preserved unless --agent resets profile defaults.
This command does not start the server.
Start with: node .crucible/serve.mjs
```

## TTY

Without `config.json` and without `--agent`, the wizard asks Cursor / Claude Code / Other.

If config already exists and you do not pass `--agent`, the wizard does not run. The CLI preserves the config.

Cancel the wizard: it does not create `.crucible/` if it did not exist. If it existed, it does not touch it. Exit 1.

## CI (no TTY)

Without `--agent` and without config:

`Pass --agent cursor, --agent claude, or --agent other when there is no TTY.`

The destination stays intact.

## Reinstall

WARNING: each install deletes the `.crucible/` tree and copies it again. Stray files in that folder (for example `stale.txt`) disappear. There is no confirm.

Exceptions:

- A valid `config.json` is rewritten and preserved, except `--agent` (resets the **host** overlay to profile defaults).
- The `memory/` directory is copied aside and restored.

CAUTION: an invalid `config.json` aborts **before** the replace. The current tree stays intact. Message: `Invalid White Room config:`.

Shipped `tree/` does not include `config.json`. The CLI writes it after the copy.

First install: empty envelopes in `memory/` (`version: 1`, `records: {}`).

The CLI does not write `crucible-lock.json`. An empty project is enough.

Next: [Serve](/white-room/serve) · [config.json](/white-room/config)
