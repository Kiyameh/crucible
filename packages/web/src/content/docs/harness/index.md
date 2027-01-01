---
title: Harness
description: Skills, rules, and docs in the repo. The CLI installs them. You pick skills; the routers always go in.
template: splash
hero:
  title: It is not an app. It is files the agent reads.
  tagline: Skills, rules, and docs in the repo. The CLI installs them. You pick skills; the routers always go in.
  image:
    alt: "Crucible Harness: skills, rules, and docs"
    dark: ../../../assets/og-harness-light.jpeg
    light: ../../../assets/og-harness.jpeg
  actions:
    - text: Get started
      link: /harness/get-started
      icon: right-arrow
sidebar:
  hidden: true
---

The harness is skills, rules, and docs. The agent reads them in the project. It does not start a server. It has no bin of its own. It is installed with the CLI.

```bash
npx --yes @kiyameh/crucible-cli
```

The `@kiyameh/crucible-harness` package is private. The CLI pulls the tree from git, pinned to a SHA.

## What it is and what it is not

What it is:

- A file tree: `agents/skills`, `agents/rules`, `docs/context`.
- Procedures (`SKILL.md`), routers to conventions, and context templates.
- Six project phases and four cross-cutting categories.

What it is not:

- It is not an app or a runtime.
- It does not write `crucible-lock.json`. The CLI does that.
- It does not install White Room.
- It is not added to the project with `npm install` as a runtime dependency.

## Benefits

- With no selection, install leaves only the two routers. Everything else is opt-in.
- A skill pulls in its dependencies. Example: `conceptualize` also installs `grill-me`.
- Context that already has text is not overwritten. Skills and rules already on disk go through preview.
- Stacks by technology, not skill by skill.
- If a context file is missing or empty, the router does not invent conventions. It continues with what is there.

## How it fits

The CLI (`@kiyameh/crucible-cli`) copies this tree into the project and leaves the lockfile. White Room can show it in a local dashboard. The harness inspects nothing and is not published as a consumer package.

## Features

Phases, in this order (the README order, not the wizard's):

| Phase | What it is for |
| --- | --- |
| 1. concept | Turn the idea into docs |
| 2. design | Domain and interface |
| 3. config | Harness bootstrap |
| 4. development | Implement |
| 5. validation | Quality |
| 6. distribution | Git and release |

Cross-cutting, at any time: core, documentation, tools, stack.

- You pick skills. They install with the dependency closure.
- `project-context` and `style-context` always go in. The first points to ecosystem, logic, interface, and DX. The second, to theme, layout, components, and content. `remove` does not take them out. `update` can refresh them.
- `clean-code` and `clean-workflow` are optional.
- Catalog stacks: Astro, CSS, Firebase, MongoDB, Next, React, Tailwind, TypeScript, Vercel.
- Context templates are empty on purpose. The CLI only copies the ones you mark. Glossary, ADR, and specs do not come from the picker; the agent creates them when it is time.
- Own, inspired, and third-party. Third-party is fetched at the catalog pin, not HEAD.

## Getting started

The harness does not install itself. Use the CLI.

1. At the project root:

```bash
npx --yes @kiyameh/crucible-cli
```

2. The wizard asks for agent, skills by phase, stack, optional rules, and each context file. Routers are not asked: they go in.

3. A whole stack:

```bash
npx --yes @kiyameh/crucible-cli install --agent cursor --technologies react --yes --target ./my-project
```

`--yes` only works without a TTY.

After install, depending on `--agent`: skills and rules in `.cursor/`, `.claude/`, or `.agents/`; docs in `docs/`; inventory in `crucible-lock.json`.

## Frequently asked questions

### How do you update it?

The CLI `update` command, against the pinned SHA and the catalog pins. It does not touch docs. Routers can be updated.

### Can it be edited?

Yes, in the project. `propose` sends only own and inspired: a PR to `main`. Docs and third-party stay out. You need authenticated `gh`.

### Does it always install core, config, tools, and documentation?

No. Only what you pick, plus dependencies and the two routers.

### Do you need Node 20 and git?

Yes, for the CLI that installs it. `propose` also needs `gh`.

### Is White Room part of the harness?

No. The dashboard is a separate package. The harness is files for the agent.

## Install

```bash
npx --yes @kiyameh/crucible-cli
```

[Get started](/harness/get-started)
