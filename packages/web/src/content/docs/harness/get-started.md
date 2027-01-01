---
title: "What is a harness"
description: "Files the agent reads. Not an app. The CLI copies them from a SHA."
sidebar:
  order: 1
---

The Harness is a tree of skills, rules, and docs. The agent reads them in the repo. It is not an app. It does not start a server. It does not write `crucible-lock.json`.

Package: `@kiyameh/crucible-harness`. It is private. It has no `bin`. The CLI installs the content from a SHA.

Landing: [Harness](/harness/)

## Three pieces

| Piece | Role |
| --- | --- |
| Harness | Source: `packages/harness` (`agents/skills`, `agents/rules`, `docs`). |
| [Crucible CLI](/cli/get-started) | Copies, updates, removes, and proposes. |
| [White Room](/white-room/get-started) | Inspects a local dashboard. |

```bash
npx --yes @kiyameh/crucible-cli
```

## What remains after install

According to `--agent`: skills and rules in `.cursor/`, `.claude/`, or `.agents/`. Docs always under `docs/`. Inventory in `crucible-lock.json`.

The CLI selects requested skills plus their dependencies. It always installs routers. The rest is opt-in.

## Origins

Each skill has `origin.kind`:

- `own` — first-party from the harness tree.
- `inspired_by` — first-party with an external lineage.
- `third_party` — fetch at the catalog pin; it does not live in `packages/harness`.

`propose` covers only own and inspired. See [Contribute](/harness/contribute).

## Source versus local install

`.cursor/` in this checkout is a local install. Publishing or editing the shipped harness means editing `packages/harness`.

Next: [Phases](/harness/phases) · [Skills](/harness/skills) · [Rules](/harness/rules)
