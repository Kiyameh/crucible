---
title: "Contribute"
description: "Edit own or inspired skills and rules, then propose a PR to main."
sidebar:
  order: 7
---

Edit **own** or **inspired** skills and rules in the project. Then `propose` opens a PR to `main`.

Do not send third-party. Do not send docs. Do not send `CLAUDE.md` or `AGENTS.md`.

## Source

Shipped content lives in `packages/harness`:

```
packages/harness/
  agents/skills/<phase>/[<tech>/]<skill>/SKILL.md
  agents/rules/*.mdc
  docs/context/<domain>/<file>.md
```

`.cursor/` in a checkout is a local install. It is not the publication source. An edit only in `.cursor/` does not enter the shipped tree until `propose` maps it, or until you copy it to `packages/harness` in the monorepo.

## Flow with the CLI

1. Install the own/inspired skill or rule.
2. Edit the destination in the consumer.
3. Run `npx --yes @kiyameh/crucible-cli propose`.
4. Confirm the recap of harness paths.

You need authenticated `gh`. Flag details: [Propose](/cli/propose).

Claude flattens skills to `.claude/skills/<name>/`. The mapping uses `origin.path` from the catalog.

## What you can edit in the monorepo

In a Crucible clone, change `packages/harness` directly. First-party requires `metadata.category` = first path segment.

Do not edit third-party stubs expecting the CLI to copy the local fork. The fetch uses the catalog pin.

Next: [Skills](/harness/skills) · [Propose](/cli/propose)
