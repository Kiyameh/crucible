---
title: "Lockfile"
description: "crucible-lock.json stores installer version, harness SHA, agent, and a hash per item."
sidebar:
  order: 6
---

The inventory lives in `<target>/crucible-lock.json`. `update`, `remove`, and `propose` read it. White Room neither writes it nor aborts because of it.

## Fields

| Field | What it is |
| --- | --- |
| `catalogVersion` | Version of the catalog used. |
| `installerVersion` | CLI version (optional). |
| `sourceRevision` | Harness SHA (fetch or `git rev-parse`). |
| `agentTarget` | `cursor`, `claude`, or `other`. |
| `installed` | Copied items. |
| `failed` | Third-party fetches that failed. The rest continues. |

Each `installed` item:

| Field | What it is |
| --- | --- |
| `kind` | `skill`, `rule`, or `doc`. |
| `name` | Canonical name. |
| `origin` | `own`, `inspired_by`, or `third_party`. |
| `dest` | Posix path relative to the target. |
| `pin` | SHA or `null`. |
| `contentHash` | `sha256` of the content. |

The hash covers file bytes, ordered by posix path. A directory includes all of its files. The index hash is the `<!-- crucible-rules -->` block, not the whole file.

An old lockfile without `kind` migrates the skills. Extra rules and docs remain as orphans.

If `agentTarget` is missing, the CLI treats the layout as `cursor`.

## Orphans

Paths that look like harness layout outside a reliable lockfile are orphans. The CLI does not overwrite or delete them until you adopt them.

Without a TTY, adopting matching requires `--yes`. If it is missing, error.

## Third-party

`third_party` skills fetch at the catalog pin, not HEAD. A failure goes into `failed[]`. The rest of the apply continues.

Next: [Agent targets](/cli/agent-targets) · [Update](/cli/update)
