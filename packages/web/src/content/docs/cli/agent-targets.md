---
title: "Agent targets"
description: "cursor, claude, or other layouts. A mismatch aborts before writing."
sidebar:
  order: 7
---

`--agent` chooses the destination layout. Values: `cursor`, `claude`, `other`. Any other value aborts.

Default if `agentTarget` is missing from the lockfile: `cursor`.

## Layouts

| | cursor | claude | other |
| --- | --- | --- | --- |
| Skills | `.cursor/skills/<origin.path>/` | `.claude/skills/<name>/` | `.agents/skills/<origin.path>/` |
| Rules | `.cursor/rules/<n>.mdc` | `.claude/rules/<n>.md` | `.agents/rules/<n>.md` |
| Index | — | `CLAUDE.md` (block) | `AGENTS.md` (block) |
| Docs | `docs/context/…` | `docs/context/…` | `docs/context/…` |
| Lockfile | `crucible-lock.json` | same | same |

Cursor does not write an index. Claude and other write a block:

```
<!-- crucible-rules -->
…
<!-- /crucible-rules -->
```

The block lists the four rules. If the context file is missing or empty, that convention does not apply.

On non-Cursor destinations, the CLI strips Cursor YAML frontmatter from rules. It rewrites `.cursor/…` pointers to the consumer destinations.

## Mismatch

If `--agent` does not match the lockfile `agentTarget`, the CLI aborts before writing:

`--agent X does not match lockfile agentTarget Y`

It does not mix `.cursor/` with `.claude/` in the same project. Switch agent with a clean target or a new lockfile.

In a TTY, `--agent` skips the selector. Without a TTY and without a lockfile, `--agent` is required:

`Pass --agent cursor, --agent claude, or --agent other when there is no TTY.`

Next: [Install](/cli/install) · [Lockfile](/cli/lockfile)
