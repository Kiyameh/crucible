---
title: "Install"
description: "install writes selected skills, routers, and crucible-lock.json."
sidebar:
  order: 2
---

`install` writes the selected harness to disk and writes `crucible-lock.json`.

```bash
npx --yes @kiyameh/crucible-cli install --target ./my-project
```

## What it writes

| Writes | Does not write |
| --- | --- |
| Selected skills and their dependencies | `.crucible/` |
| `project-context` and `style-context` routers | `docs/GLOSSARY.md`, `docs/adr/`, `docs/specs/` |
| Optional rules if you select them | Unselected skills |
| Empty or missing `docs/context` docs | Docs with content (it only records them) |
| `CLAUDE.md` / `AGENTS.md` (block, not Cursor) | |

A second `install` is additive. Unchecking a skill does not delete it. Use [Remove](/cli/remove).

## TTY

With no selection flags, the wizard asks for:

1. Agent (`--agent` or lockfile skip this step).
2. Skills by phase. Menu order is not 1-6. See [Phases](/harness/phases).
3. Stack by `technology`.
4. Optional rules `clean-code` and `clean-workflow`.
5. Each file in `docs/context`.
6. Recap: selected vs dependencies.
7. Orphans: adopt or leave.
8. Preview of existing skills/rules.

Empty phases are skipped. The wizard `content` phase has no skills today.

## CI (no TTY)

You need at least one selection flag: `--skills`, `--technologies`, `--rules`, or `--docs`.

Without a lockfile, `--agent` is required.

CAUTION: without a TTY, overwrite of existing skills/rules requires `--yes`. If it is missing, the CLI aborts.

```bash
npx --yes @kiyameh/crucible-cli install \
  --agent cursor \
  --technologies react,typescript \
  --rules clean-code \
  --docs logic/fetching,dx/testing \
  --yes
```

`--docs` uses `domain/filename` without `.md`. Example: `logic/fetching`.

## Skills and dependencies

Selected skills pull in dependencies. You cannot omit a dep. A dep cycle aborts.

`--technologies` installs every skill for that `technology`. See [Stacks](/harness/stacks).

Unknown names in flags: warn and continue.

## Overwrite

New skills: copy with no preview.

Existing skills and rules: plan `new` / `changed` / `unchanged`, unified diff, one confirm. `unchanged` is not rewritten.

WARNING: confirming the preview overwrites the local file. Cancel if you do not want to lose edits.

Docs with content: never overwrite. The CLI records them in the lockfile. Empty or missing docs are copied.

## Orphans

Paths that look like harness layout without a reliable lockfile are orphans. In a TTY you choose adopt or leave. Without a TTY, adopt requires `--yes`.

Without a lockfile and with harness trees, the CLI does not crash: it treats those paths as orphans.

## Agent

`--agent cursor|claude|other` sets the layout. Default if the field is missing from the lockfile: `cursor`.

If `--agent` does not match the lockfile `agentTarget`, the CLI aborts before writing. See [Agent targets](/cli/agent-targets).

## Success

Without a TTY: lockfile JSON to stdout. With a TTY: short summary.

Next: [Lockfile](/cli/lockfile) · [Update](/cli/update)
