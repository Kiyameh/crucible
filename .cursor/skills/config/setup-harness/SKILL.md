---
name: setup-harness
description: Bootstrap a project harness from the public Crucible CLI. Use when starting a project, installing crucible skills, or running the harness setup wizard.
metadata:
  version: "1.7.0"
  updated: "2026-12-22"
  dependencies: ""
---

# Setup Harness

Install the Crucible harness with the public Crucible CLI from npm. The CLI fetches Harness content by pin (`packages/harness`: `agents/skills`, `agents/rules`, `docs`). The dashboard is a separate White Room command; do not expect Crucible CLI to copy `.crucible/`. Run the CLI; do not clone the Crucible repo by hand.

Requires Node 20+ and git.

```bash
npx --yes @kiyameh/crucible-cli
```

From a local Crucible checkout:

```bash
cd packages/cli
npx tsx src/cli.ts --target <project-root>
```

Non-TTY sessions (agents, CI, pipes) must pass `--skills` and/or `--technologies`. Do not try to drive the keyboard menu. Otherwise the CLI errors.

```bash
npx --yes @kiyameh/crucible-cli --skills conceptualize,implement --technologies react,css --target <project-root>
```

If the person asked for White Room (the local dashboard), install it with a second command. It replaces `<target>/.crucible/` entirely and does not write a lockfile.

```bash
npx --yes @kiyameh/crucible-white-room --target <project-root>
```

From a local checkout: `cd packages/white-room` then `npx tsx src/cli.ts --target <project-root>`. Serve with `node .crucible/serve.mjs` from the project root. White Room does not start the server.

Unreleased git fallback (not the default): `npx --yes github:Kiyameh/crucible#path:packages/cli` and `npx --yes github:Kiyameh/crucible#path:packages/white-room`.

Flags (Crucible CLI): `--target` (default cwd), `--skills`, `--technologies`, `--yes`, `--help`. `--source` and `--catalog` are optional local/dev overrides, not the default path. There is no `--studio`.

## 1. Target

Use the workspace root as `--target` unless the user names another path.

Done when the target project root is known.

## 2. Run the CLI

If the session is non-TTY, or the user already passed `--skills` or `--technologies`, run the non-interactive Crucible CLI command.

Otherwise run `npx --yes @kiyameh/crucible-cli` in the target project's own terminal so the person can use the keyboard menu (arrows, space, enter). Phases: Concept, Design, Development, Stack (by technology, filterable), Content, Validation, Distribution. Empty phases are skipped. Do not run that unflagged command from an agent session.

Always-on categories (`config`, `tools`, `documentation`, `core`), `.cursor/rules/`, and `docs/` install without asking. Crucible CLI never creates, replaces, or deletes `.crucible/`.

Overwrite policy: existing skills are replaced; existing rule files and docs files are left untouched.

Third-party skills come from the official remote at the catalog pin (SHA, not a branch). Fetch failures are recorded in `crucible-lock.json` under `failed`; the CLI continues.

Non-interactive runs print `crucible-lock.json` to stdout. Interactive TTY runs print a short summary instead.

Done when the CLI exits 0 and `crucible-lock.json` exists at the target root.

## 3. Report

Read `crucible-lock.json`. Summarize installed skills, origins, pins, and any `failed` third-party fetches.

Done when the user has that summary.
