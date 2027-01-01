---
title: "Phases"
description: "Six serial phases and four transversal categories. Wizard order is not 1–6."
sidebar:
  order: 2
---

The harness conceptual map is six serial phases and four transversal categories.

## Map 1–6

| # | Phase | Job |
| --- | --- | --- |
| 1 | `concept` | From a vague idea to shared docs. |
| 2 | `design` | Domain and interface. |
| 3 | `config` | Bootstrap and validate the harness. |
| 4 | `development` | Implement, diagnose, review. |
| 5 | `validation` | Quality, tests, a11y. |
| 6 | `distribution` | Git and release. |

Transversals (they do not run in series): `core`, `documentation`, `tools`, `stack`.

The agent does not walk the phases on its own. The human chooses skills. The CLI closes dependencies.

## Wizard order

The `install` menu does not follow 1–6. It asks for `config`, `tools`, `documentation`, and `core` first:

1. `config`
2. `tools`
3. `documentation`
4. `core`
5. `concept`
6. `design`
7. `development`
8. `stack`
9. `content`
10. `validation`
11. `distribution`

Empty phases are skipped.

The `content` phase is in the model. The current catalog has 0 skills with `phase: "content"`. The `write-for-*` skills live in `tools`.

## How to choose

TTY: the wizard groups by phase, then by `technology`. Non-TTY: `--skills` and `--technologies`. See [Install](/cli/install).

A second install is additive. Unchecking does not uninstall.

Next: [Skills](/harness/skills) · [Stacks](/harness/stacks)
