---
title: "Troubleshooting"
description: "TTY, --yes, lockfile, git, fetch, and agent mismatch errors."
sidebar:
  order: 8
---

| Symptom | Cause | What to do |
| --- | --- | --- |
| `"--yes is only valid without a TTY."` | `--yes` in a terminal. | Remove `--yes`. Confirm in the wizard. |
| `Pass --agent cursor, --agent claude, or --agent other when there is no TTY.` | CI with no lockfile and no `--agent`. | Pass `--agent`. |
| `--agent X does not match lockfile agentTarget Y` | The flag does not match the lockfile. | Use the same agent or a new target. |
| `Existing skills or rules need --yes to overwrite when there is no TTY.` | Destinations already exist. | Pass `--yes` or use a TTY. |
| `No harness lockfile. Run install or adopt first.` | `remove` with no lockfile. | Run `install` first. |
| `No managed skills or rules to update. Run install or adopt first.` | `update` with no managed skills/rules. | Install or adopt. |
| `Pass install, update, remove, or propose…` | CI with no command and no install flags. | Pass a subcommand. |
| Unknown command + USAGE | Typo in the subcommand. | Use `install`, `update`, `remove`, or `propose`. |
| `--all` with no command does not install | `--all` does not imply `install`. | Pass `update` or `remove`. |
| git missing | `install` / `update` / `propose` need git. | Install git. `remove` does not require it. |
| gh missing or `gh auth status` fails | `propose` requires authenticated `gh`. | `gh auth login`. |
| Harness fetch aborts | `agents/skills` is missing after the clone. | Check network, SHA, and `--source`. |
| Unknown names | Flag with a skill/tech/rule/doc that is not in the catalog. | Warn and continue. Fix the name. |
| Circular deps | The skill closure forms a cycle. | Remove the skill that closes the cycle. |
| Docs do not change on `update` | By design. | `update` does not touch docs. |
| Router is not deleted | By design. | `remove` does not remove routers or docs. |
| Wizard cancel | `SetupCancelled`. | Zero writes. Run it again. |

`--help` does not install and does not require git.

Next: [Reference](/cli/reference) · [Get started](/cli/get-started)
