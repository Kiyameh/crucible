---
title: White Room
description: Inspects skills, rules, and docs from disk, source by source. Install does not start the server. Binds to 127.0.0.1.
template: splash
hero:
  title: Install a local dashboard in `.crucible/`
  tagline: Inspects skills, rules, and docs from disk, source by source. Install does not start the server. Binds to 127.0.0.1.
  image:
    alt: "Crucible White Room: skills and rules under control"
    dark: ../../../assets/og-white-room-light.jpeg
    light: ../../../assets/og-white-room.jpeg
  actions:
    - text: Get started
      link: /white-room/get-started
      icon: right-arrow
sidebar:
  hidden: true
---

White Room copies a static dashboard into the project. It inspects skills, rules, and docs already on disk. It does not install the harness. Install does not start the server.

The UI says **Crucible**. The package you install is White Room (`@kiyameh/crucible-white-room`).

```bash
npx --yes @kiyameh/crucible-white-room
```

```bash
node .crucible/serve.mjs
```

You need Node 20 or later. Serve listens on `127.0.0.1:4320`.

## What it is and what it is not

What it is:

- A CLI that copies `tree/` to `<project>/.crucible/` and writes `config.json`.
- A separate loopback server that reads one active source.
- An inspector of host, user, and linked. One inventory at a time, no merge.

What it is not:

- It is not the harness. It does not copy agent skills, rules, or docs.
- It is not the harness CLI. They are separate packages.
- It is not a framework. Static HTML plus a `serve.mjs`.
- It does not start HTTP on install.

Note: the dashboard was called Crucible Studio when it was mixed in with the harness installer. Today it is this package.

## Benefits

- You see one local tree without mixing clones. `GET /api/inventory` reads only the active source.
- You add other repos from Settings (linked) and switch with the selector.
- A reinstall updates the tree and keeps a valid `config.json` and all of `memory/`.
- It opens an empty project. No harness or lockfile is required.

## How it fits

The harness CLI writes skills, rules, and docs. White Room does not. The harness is files for the agent. White Room is an HTTP inspector on `127.0.0.1`. It works in an empty repo.

## Features

- The skills map groups by memory categories, not by CLI phases. Each card has a 1–5 score, tags, and a stale warning. There are screens for categories and relations.
- Rules come from `.md` / `.mdc` files recursively, plus `CLAUDE.md` and `AGENTS.md`. Scope can be always, glob, or none.
- Docs lists any `.md` under the source `docsRoot`, with a tree and preview.
- Settings covers Cursor, Claude, or Other profile, roots, user, linked, and memory reset.
- Host and user are not deleted. Linked are. Two projects with the same root on disk are not added.
- Memory lives in `.crucible/memory/` (skills, rules, tags, categories, dependencies). Docs have no memory.
- Bind is fixed to `127.0.0.1`. There is no host flag. Default port is 4320. If it is in use, it fails; it does not look for another.

## Getting started

1. Copy the dashboard. On TTY, pick an agent. In CI, pass `--agent`:

```bash
npx --yes @kiyameh/crucible-white-room
```

```bash
npx --yes @kiyameh/crucible-white-room --target ./my-project --agent cursor
```

2. Start serve (it is not the npm bin):

```bash
node .crucible/serve.mjs
```

```bash
node .crucible/serve.mjs --port 4500
```

3. Open `http://127.0.0.1:4320`. Routes: Skills, Rules (`/rules.html`), Docs (`/docs.html`), Settings (`/settings.html`).

Fallback git: `npx --yes github:Kiyameh/crucible#path:packages/white-room`.

## Frequently asked questions

### Is it local only?

Yes. It listens on `127.0.0.1`. There is no flag to change the host. `/api/file` only serves roots and indexes of the active source. Files under `memory/` served statically return 403.

### Does a reinstall delete everything?

The tree, yes: extras in `.crucible/` disappear. Exceptions: a valid `config.json` is rewritten while preserved; `memory/` is restored. Invalid config JSON aborts before replacing anything.

### Do you need the harness?

No. With no skills or rules, the map opens empty. The harness CLI does not install White Room.

### Does install start the server?

No. Afterward: `node .crucible/serve.mjs`.

## Install and serve

```bash
npx --yes @kiyameh/crucible-white-room
```

```bash
node .crucible/serve.mjs
```

[Get started](/white-room/get-started)
