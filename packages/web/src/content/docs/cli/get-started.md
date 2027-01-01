---
title: "Get started"
description: "Node 20, git, TTY vs CI, and the first Crucible CLI install."
sidebar:
  order: 1
---

Crucible CLI copies skills, rules, and `docs/context` into a project. It leaves an inventory in `crucible-lock.json`.

It does not install White Room. It does not create `.crucible/`. The content lives in the [Harness](/harness/get-started).

Landing: [CLI](/cli/)

## Requirements

- Node 20 or later.
- `git` on `PATH`.
- Target: project root (`--target`, defaults to cwd).

`propose` also requires authenticated `gh`. See [Propose](/cli/propose).

## First command

```bash
npx --yes @kiyameh/crucible-cli
```

`--help` prints USAGE and does not require git. It installs nothing.

Install into another directory:

```bash
npx --yes @kiyameh/crucible-cli install --target ./my-project
```

## TTY vs CI

| Environment | What happens |
| --- | --- |
| TTY, no subcommand | Menu: `install`, `update`, `remove`, `propose`. |
| TTY, `install` without selection flags | Wizard: agent, phases, rules, docs. |
| No TTY | Pass a command and its flags. There is no menu. |

`--yes` is valid only without a TTY. In a TTY the CLI aborts with `"--yes is only valid without a TTY."`

If you cancel the wizard, the CLI writes nothing.

## First install in a TTY

1. Run `npx --yes @kiyameh/crucible-cli`.
2. Choose `install` from the menu.
3. Choose the agent (`cursor`, `claude`, or `other`) if you do not pass `--agent`.
4. Select skills by phase, one stack, optional rules, and each context doc.
5. Confirm the recap (selected vs dependencies).
6. If there are orphans, adopt or leave them.
7. If skills or rules already exist, review the preview and confirm.

The CLI writes destinations and `crucible-lock.json`. In a TTY it prints a summary, not JSON.

The `project-context` and `style-context` routers always install. Skills install only if you select them or they are a dependency. See [Install](/cli/install).

## First install in CI

1. Pass `install` (or selection flags with no command).
2. Include at least one of `--skills`, `--technologies`, `--rules`, `--docs`.
3. If there is no lockfile, pass `--agent`.
4. If there is an overwrite or orphans to adopt, pass `--yes`.

Stdout: lockfile JSON. Errors go to stderr. Exit 1 on failure.

```bash
npx --yes @kiyameh/crucible-cli install \
  --target ./my-project \
  --agent cursor \
  --skills conceptualize,implement \
  --yes
```

## What this CLI does not do

- It does not copy White Room.
- It does not install every skill by default.
- It does not overwrite a context `.md` that has content.
- It does not mix agent targets. If `--agent` does not match the lockfile, it aborts.

Next: [Install](/cli/install) · [Agent targets](/cli/agent-targets) · [Reference](/cli/reference)
