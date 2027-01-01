---
title: Crucible CLI
description: Copies skills, rules, and docs into the project. Does not leave a dashboard. Skills on request; routers always.
template: splash
hero:
  title: Install the agent harness in the repo
  tagline: Copies skills, rules, and docs into the project. Does not leave a dashboard. Skills on request; routers always.
  image:
    alt: Crucible CLI from the terminal
    dark: ../../../assets/og-cli-light.jpeg
    light: ../../../assets/og-cli.jpeg
  actions:
    - text: Get started
      link: /cli/get-started
      icon: right-arrow
sidebar:
  hidden: true
---

The CLI copies skills, rules, and `docs/context` into the project. It leaves a lockfile. It does not install White Room or write `.crucible/`.

```bash
npx --yes @kiyameh/crucible-cli
```

You need Node 20 or later, and git. The TUI is in English.

## What it is and what it is not

What it is:

- The tool that installs, updates, and removes the harness, and proposes changes to the canonical tree.
- A command with a TTY menu and flags in CI.
- Per-agent target: Cursor (default), Claude Code, or Other.

What it is not:

- It is not the harness. The harness is the files the CLI copies.
- It is not White Room. The dashboard is a separate package.
- It is not a server. It does not open ports.
- It does not clone the Crucible repo by hand to install.

## Benefits

- It does not leave you a dashboard by accident. The CLI does not create or delete `.crucible/`.
- Skills and rules that already exist go through preview on TTY. In CI, overwrite requires `--yes`.
- A docs `.md` that already has content is not overwritten. `update` does not touch docs either.
- Content is pinned to a SHA, not to `main`.
- If you pick a skill, its dependencies come with it. You cannot leave a dep out.

## How it fits

The harness is the content. The CLI copies it and leaves `crucible-lock.json`. White Room inspects the disk and writes `.crucible/`; the CLI does not touch that folder.

## Features

- `install`, `update`, `remove`, and `propose`.
- `--agent cursor|claude|other`. Cursor writes `.cursor/`. Claude writes `.claude/` and a block in `CLAUDE.md`. Other writes `.agents/` and a block in `AGENTS.md`. Docs always go in `docs/context/`.
- Skills only if you pick them or they are a dependency. The `project-context` and `style-context` routers always go in. `remove` does not take them out.
- `clean-code` and `clean-workflow` are optional.
- `--technologies` installs every skill for that technology.
- `crucible-lock.json` stores installer version, harness SHA, agent, and a hash per item.
- Third-party at the catalog pin, not HEAD. If one fails, it lands in `failed` and the rest continues.
- `propose` opens a PR to `main` with own and inspired skills or rules. You need `gh`. It does not send docs or third-party.

## Getting started

1. At the project root, with a TTY:

```bash
npx --yes @kiyameh/crucible-cli
```

2. Or with an explicit target:

```bash
npx --yes @kiyameh/crucible-cli install --target ./my-project
```

3. In CI, no menu. A first install requires `--agent` and at least one selection flag. `--yes` only works without a TTY:

```bash
npx --yes @kiyameh/crucible-cli install --agent cursor --skills grill-me --yes --target ./my-project
```

Help, without installing:

```bash
npx --yes @kiyameh/crucible-cli --help
```

Fallback git: `npx --yes github:Kiyameh/crucible#path:packages/cli`.

## Frequently asked questions

### Does it install White Room?

No. There is no flag for the dashboard. White Room is `@kiyameh/crucible-white-room`.

### Does it install every skill?

No. Only the ones you pick, plus their dependencies. The routers always go in.

### Does it overwrite my docs?

No, if the `.md` already has content. An empty or missing doc you selected does get filled in.

### Can I remove the routers?

No. `project-context` and `style-context` (and the `CLAUDE.md` / `AGENTS.md` block) are not removed by `remove`.

### Does CI open the menu?

No. Pass a command and flags. `--yes` in an interactive terminal is an error.

### Do I need `gh`?

Only for `propose`. Install, update, and remove do not use it. Install and update do require git.

### Does Node 18 work?

No. The minimum engine is Node 20.

### Can I switch agents midway?

A `--agent` different from the lockfile aborts before writing. It does not mix `.cursor/` with `.claude/`.

## Install

```bash
npx --yes @kiyameh/crucible-cli
```

[Get started](/cli/get-started)
