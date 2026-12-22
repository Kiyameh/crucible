---
name: setup-harness
description: Bootstrap a project harness from the public Crucible CLI. Use when starting a project, installing crucible skills, or running the harness setup wizard.
metadata:
  version: "1.8.0"
  updated: "2026-12-22"
  dependencies: ""
---

# Setup Harness

Install the Crucible harness with the public Crucible CLI from npm. The CLI fetches Harness content at the git SHA in `harnessRef.ref` (`packages/harness`: `agents/skills`, `agents/rules`, `docs`). The dashboard is a separate White Room command; do not expect Crucible CLI to copy `.crucible/`. Run the CLI; do not clone the Crucible repo by hand.

Requires Node 20+ and git.

```bash
npx --yes @kiyameh/crucible-cli
```

From a local Crucible checkout:

```bash
cd packages/cli
npx tsx src/cli.ts --target <project-root>
```

Non-TTY sessions (agents, CI, pipes) must pass at least one of `--skills`, `--technologies`, `--rules`, or `--docs`. Add `--yes` only when overwrite of existing skills/rules is intended. `--yes` is invalid on a TTY. Do not try to drive the keyboard menu.

```bash
npx --yes @kiyameh/crucible-cli --skills conceptualize,implement --technologies react,css --rules clean-code --docs ecosystem/repository,styling/theme --target <project-root>
```

If the person asked for White Room (the local dashboard), install it with a second command. It replaces `<target>/.crucible/` entirely and does not write a lockfile.

```bash
npx --yes @kiyameh/crucible-white-room --target <project-root>
```

From a local checkout: `cd packages/white-room` then `npx tsx src/cli.ts --target <project-root>`. Serve with `node .crucible/serve.mjs` from the project root. White Room does not start the server.

Unreleased git fallback (not the default): `npx --yes github:Kiyameh/crucible#path:packages/cli` and `npx --yes github:Kiyameh/crucible#path:packages/white-room`.

Flags (Crucible CLI): `--target` (default cwd), `--skills`, `--technologies`, `--rules`, `--docs`, `--yes` (non-TTY overwrite only), `--help`. `--source` and `--catalog` are optional local/dev overrides, not the default path. There is no `--studio`. `update`, `remove`, and `propose` are not this command.

## 1. Target

Use the workspace root as `--target` unless the user names another path.

Done when the target project root is known.

## 2. Run the CLI

If the session is non-TTY, or the user already passed selection flags, run the non-interactive Crucible CLI command.

Otherwise run `npx --yes @kiyameh/crucible-cli` in the target project's own terminal so the person can use the keyboard menu (arrows, space, enter). Phases include config, tools, documentation, core, Concept, Design, Development, Stack (by technology, filterable), Content, Validation, Distribution. Empty phases are skipped. Optional rules: `clean-code` and `clean-workflow`. Context docs: one filterable list of `docs/context` files (`domain/filename`). Do not run that unflagged command from an agent session.

No skill installs unless selected or pulled as a dependency. Routers `project-context` and `style-context` always install. Unselected `docs/context` files are absent. GLOSSARY, adr, and specs are not part of this picker. Crucible CLI never creates, replaces, or deletes `.crucible/`.

Overwrite policy: new items copy without a diff. Existing skills and rules preview (new/changed/unchanged, unified diff, one confirm) then overwrite only if accepted. Non-empty context docs are never overwritten; empty or missing selected docs are filled.

Third-party skills come from the official remote at the catalog pin (SHA, not a branch). Fetch failures are recorded in `crucible-lock.json` under `failed`; the CLI continues.

Non-interactive runs print `crucible-lock.json` to stdout. Interactive TTY runs print a short summary instead.

Done when the CLI exits 0 and `crucible-lock.json` exists at the target root.

## 3. Report

Read `crucible-lock.json`. Summarize installed skills, rules, and docs (kind, origin, pin, hash) and any `failed` third-party fetches.

Done when the user has that summary.
