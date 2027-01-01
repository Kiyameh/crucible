---
title: "Remove"
description: "remove deletes managed skills and optional rules. It does not remove routers or docs."
sidebar:
  order: 4
---

`remove` deletes managed skills and optional rules. It rewrites the lockfile without those rows.

```bash
npx --yes @kiyameh/crucible-cli remove
```

WARNING: `remove` deletes files from the project. There is no trash. Confirm the list of destinations.

## What it does not remove

- `project-context` and `style-context` routers.
- Index `CLAUDE.md` / `AGENTS.md`.
- Docs under `docs/`.

If a flag names a router, the CLI warns `"Cannot remove context router"` and skips it.

`--all` is every removable. It still excludes routers and index.

## Requirements

You need `crucible-lock.json`. If it is missing:

`No harness lockfile. Run install or adopt first.`

`remove` does not call `git`. `--agent` must match the lockfile.

## TTY

The selector preselects nothing. Confirm the destinations before deleting.

## CI (no TTY)

Pass `--skills` and/or `--rules` and/or `--all`, plus `--yes`.

```bash
npx --yes @kiyameh/crucible-cli remove --skills conceptualize --yes
npx --yes @kiyameh/crucible-cli remove --all --yes
```

CAUTION: `--yes` deletes with no preview. It is valid only without a TTY.

Next: [Rules](/harness/rules) · [Lockfile](/cli/lockfile)
