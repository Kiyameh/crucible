---
title: "Propose"
description: "propose opens a PR of own and inspired edits. You need authenticated gh."
sidebar:
  order: 5
---

`propose` opens a PR against `main` of the canonical repo with local own or inspired edits.

It does not mutate the consumer lockfile. It does not include docs or `third_party` skills. It does not include `CLAUDE.md` or `AGENTS.md`.

```bash
npx --yes @kiyameh/crucible-cli propose
```

## Requirements

- `git` and `gh` on `PATH`.
- `gh auth status` OK (`gh auth login` if needed).
- own/inspired skills or rules present on disk.

The canonical source is `packages/harness`, not `.cursor/`. See [Contribute](/harness/contribute).

## TTY

It lists installed own/inspired items. It marks `modified`. It preselects the modified ones. It shows the recap of harness paths and asks for confirm.

## CI (no TTY)

Pass `--skills` and/or `--rules` plus `--yes`. There is no `--all`.

```bash
npx --yes @kiyameh/crucible-cli propose --skills write-for-devs --yes
```

## What it does

1. Clones the canonical remote into a temp.
2. Copies the consumer destinations into `packages/harness/agents/skills|rules/…`.
3. Creates a commit.
4. Pushes to origin. If that fails, it runs `gh repo fork`.
5. Opens a PR with `gh pr create --base main`.

In a TTY: `Opened pull request:` plus the URL. Without a TTY: the URL to stdout.

Claude uses the catalog `origin.path`, not the consumer's flat path.

Next: [Contribute](/harness/contribute) · [Reference](/cli/reference)
