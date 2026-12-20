---
name: setup-harness
description: Bootstrap a project harness from the public Crucible CLI. Use when starting a project, installing crucible skills, or running the harness setup wizard.
metadata:
  version: "1.1.0"
  updated: "2026-12-20"
  dependencies: ""
---

# Setup Harness

Install Crucible with the public CLI from GitHub. Do not clone the Crucible repo, do not install from npm, and do not run `setup_harness.py`.

```bash
npx --yes github:Kiyameh/crucible#path:cli
```

From a local Crucible checkout:

```bash
cd cli
npx tsx src/cli.ts --target <project-root>
```

Non-interactive (CI / known selection):

```bash
npx --yes github:Kiyameh/crucible#path:cli --skills conceptualize,implement --technologies react,css --target <project-root>
```

## 1. Target

Use the workspace root as `--target` unless the user names another path.

Done when the target project root is known.

## 2. Run the CLI

If the user already passed `--skills` or `--technologies`, run the non-interactive command.

Otherwise run `npx --yes github:Kiyameh/crucible#path:cli` in the target project so the TTY wizard can ask, in order: Concept, Design, Development, Stack (by technology folder), Content, Validation, Distribution.

Always-on categories (`config`, `tools`, `documentation`, `core`), `.cursor/rules/`, and `docs/` install without asking.

Done when the CLI exits 0 and `crucible-lock.json` exists at the target root.

## 3. Report

Read `crucible-lock.json`. Summarize installed skills, origins, pins, and any `failed` third-party fetches.

Done when the user has that summary.
