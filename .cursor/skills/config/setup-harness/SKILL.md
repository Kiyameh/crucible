---
name: setup-harness
description: Bootstrap a project harness from the public Crucible CLI. Use when starting a project, installing crucible skills, or running the harness setup wizard.
metadata:
  version: "1.5.0"
  updated: "2026-12-20"
  dependencies: ""
---

# Setup Harness

Install Crucible with the public CLI from GitHub. The source of truth is `template/` (`agents/skills`, `agents/rules`, `docs`, `.crucible/`). Local checkouts read that folder; npx sparse-checkouts it. The package is private and is not published to npm. Run the CLI; do not clone the Crucible repo by hand.

Requires Node 20+ and git.

```bash
npx --yes github:Kiyameh/crucible#path:cli
```

From a local Crucible checkout:

```bash
cd cli
npx tsx src/cli.ts --target <project-root>
```

Non-TTY sessions (agents, CI, pipes) must pass `--skills` and/or `--technologies`. Do not try to drive the keyboard menu. Otherwise the CLI errors.

```bash
npx --yes github:Kiyameh/crucible#path:cli --skills conceptualize,implement --technologies react,css --target <project-root>
```

Pass `--studio` to copy Harness Studio into `.crucible/`. `--yes` does not install Studio.

Flags: `--target` (default cwd), `--skills`, `--technologies`, `--yes`, `--studio`, `--help`. `--source` and `--catalog` are optional local/dev overrides, not the default path.

## 1. Target

Use the workspace root as `--target` unless the user names another path.

Done when the target project root is known.

## 2. Run the CLI

If the session is non-TTY, or the user already passed `--skills` or `--technologies`, run the non-interactive command.

Otherwise run `npx --yes github:Kiyameh/crucible#path:cli` in the target project's own terminal so the person can use the keyboard menu (arrows, space, enter). Phases: Concept, Design, Development, Stack (by technology, filterable), Content, Validation, Distribution. Empty phases are skipped. Do not run that unflagged command from an agent session.

Always-on categories (`config`, `tools`, `documentation`, `core`), `.cursor/rules/`, and `docs/` install without asking. Studio is opt-in: TTY asks after the skill recap (default no); non-TTY needs `--studio`. A Studio install replaces `.crucible/` entirely. Without Studio, an existing `.crucible/` is left alone.

Overwrite policy: existing skills are replaced; existing rule files and docs files are left untouched. `.crucible/` is replaced only when Studio is installed.

Third-party skills come from the official remote at the catalog pin (SHA, not a branch). Fetch failures are recorded in `crucible-lock.json` under `failed`; the CLI continues.

Non-interactive runs print `crucible-lock.json` to stdout. Interactive TTY runs print a short summary instead.

Done when the CLI exits 0 and `crucible-lock.json` exists at the target root.

## 3. Report

Read `crucible-lock.json`. Summarize installed skills, origins, pins, and any `failed` third-party fetches.

Done when the user has that summary.
