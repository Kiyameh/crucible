---
title: "Update"
description: "update refreshes managed skills and rules from the pinned SHA. It does not touch docs."
sidebar:
  order: 3
---

`update` refreshes managed skills and rules from the CLI SHA and the catalog pins.

It does not touch docs. Routers can be updated.

```bash
npx --yes @kiyameh/crucible-cli update
```

## Requirements

You need a lockfile with managed skills or rules.

If there is no lockfile, or it has only docs, the CLI aborts:

`No managed skills or rules to update. Run install or adopt first.`

`git` is required. `--agent` must match the lockfile. See [Agent targets](/cli/agent-targets).

## TTY

The wizard shows a preview. It preselects items whose hash does not match. It reuses the overwrite confirm from `install`.

## CI (no TTY)

Pass `--skills` and/or `--rules` and/or `--all`, plus `--yes`.

`--all` is the hash mismatches. It does not include `unchanged` items.

```bash
npx --yes @kiyameh/crucible-cli update --all --yes
```

CAUTION: `--yes` overwrites `changed` destinations with no preview. It is valid only without a TTY.

## What does not change

- No file under `docs/`.
- Skills or rules that are not managed in the lockfile.
- Items whose hash already matches (unless you name them and the remote content differs).

To add new skills use [Install](/cli/install). To delete use [Remove](/cli/remove).

Next: [Lockfile](/cli/lockfile) · [Troubleshooting](/cli/troubleshooting)
