---
title: Crucible
description: Three products. The Harness is files. The CLI installs them. White Room inspects them.
template: splash
hero:
  title: Crucible
  tagline: The Harness is files. The CLI installs them. White Room inspects them.
  image:
    alt: "Crucible products: Harness, White Room, CLI, and VS Code extension"
    dark: ../../assets/og-home-light.jpeg
    light: ../../assets/og-home.jpeg
  actions:
    - text: CLI
      link: /cli/
      icon: right-arrow
      variant: primary
    - text: Harness
      link: /harness/
      icon: right-arrow
      variant: secondary
    - text: White Room
      link: /white-room/
      icon: right-arrow
      variant: secondary
---

Crucible is three products. The Harness is files. The CLI installs them. White Room inspects them.

## Products

| Product | Package | What it does |
| --- | --- | --- |
| [Crucible CLI](/cli/) | `@kiyameh/crucible-cli` | Installs, updates, removes, and proposes the harness. |
| [Harness](/harness/) | `@kiyameh/crucible-harness` (private, no bin) | Skills, rules, and docs the agent reads. |
| [White Room](/white-room/) | `@kiyameh/crucible-white-room` | Copies a local dashboard to `.crucible/`. |

The CLI does not create `.crucible/`. White Room does not write skills, rules, docs, or `crucible-lock.json`. The Harness has no bin.

## Install the harness

```bash
npx --yes @kiyameh/crucible-cli
```

## Install White Room

```bash
npx --yes @kiyameh/crucible-white-room
```

The install does not start the server.

```bash
node .crucible/serve.mjs
```
