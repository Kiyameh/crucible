---
name: setup-harness
description: Bootstrap a project harness from the public Crucible CLI. Use when starting a project, installing crucible skills, or running the harness setup wizard.
metadata:
  version: "1.12.0"
  updated: "2026-12-22"
  dependencies: ""
  category: config
---

# Setup Harness

Install the Crucible harness with the public Crucible CLI from npm. The CLI fetches Harness content at the git SHA in `harnessRef.ref` (`packages/harness`: `agents/skills`, `agents/rules`, `docs`). Run the CLI; do not clone the Crucible repo by hand.

Requires Node 20+ and git.

```bash
npx --yes @kiyameh/crucible-cli
```

From a local Crucible checkout:

```bash
cd packages/cli
npx tsx src/cli.ts --target <project-root>
```

On a TTY, `install` asks for the agent target first: Cursor (`.cursor/skills` nested + `.mdc` rules), Claude Code (flat `.claude/skills/<name>` + `.claude/rules/*.md` + `CLAUDE.md`), or Other (nested `.agents/skills` + `AGENTS.md`). `--agent cursor|claude|other` skips that selector. Non-TTY install requires `--agent` unless `crucible-lock.json` already has `agentTarget` (a missing field means cursor). `--agent` that disagrees with the lockfile aborts before writes.

Non-TTY sessions (agents, CI, pipes) must pass at least one of `--skills`, `--technologies`, `--rules`, or `--docs` for `install`, plus `--agent` on a first install. Add `--yes` only when overwrite of existing skills/rules is intended. `--yes` is invalid on a TTY. Do not try to drive the keyboard menu.

```bash
npx --yes @kiyameh/crucible-cli --agent cursor --skills conceptualize,implement --technologies react,css --rules clean-code --docs ecosystem/repository,styling/theme --target <project-root>
```

To refresh managed skills and rules from this CLI's Harness SHA and catalog pins, run `update` with `--skills` and/or `--rules` and/or `--all`, plus `--yes`. `--all` is every skill/rule whose content hash differs from remote, not unchanged items. Docs are not updated. Routers can be updated.

```bash
npx --yes @kiyameh/crucible-cli update --all --yes --target <project-root>
npx --yes @kiyameh/crucible-cli update --skills conceptualize --rules clean-code --yes --target <project-root>
```

To delete managed skills and optional rules, run `remove` with `--skills` and/or `--rules` and/or `--all`, plus `--yes`. `--all` is every removable item except the context routers. Docs are not removed. `project-context` and `style-context` cannot be removed; naming them warns and skips.

```bash
npx --yes @kiyameh/crucible-cli remove --skills conceptualize --yes --target <project-root>
npx --yes @kiyameh/crucible-cli remove --all --yes --target <project-root>
```

To open a GitHub pull request with local own or inspired skill/rule edits, run `propose`. Docs and third-party skills are excluded. Requires `gh` on PATH and an authenticated `gh` session. Non-TTY needs `--skills` and/or `--rules` plus `--yes`. `--yes` is invalid on a TTY. Success prints the PR URL.

```bash
npx --yes @kiyameh/crucible-cli propose --skills conceptualize --rules clean-code --yes --target <project-root>
```

Unreleased git fallback (not the default): `npx --yes github:Kiyameh/crucible#path:packages/cli`.

Flags (Crucible CLI): `--target` (default cwd), `--agent cursor|claude|other`, `--skills`, `--technologies`, `--rules`, `--docs`, `--all` (`update`: hash mismatches; `remove`: removable except routers), `--yes` (non-TTY apply only), `--help`. `--source` and `--catalog` are optional local/dev overrides, not the default path. There is no `--studio`. Commands: `install`, `update`, `remove`, `propose`.

## 1. Target

Use the workspace root as `--target` unless the user names another path.

Done when the target project root is known.

## 2. Run the CLI

If the session is non-TTY, or the user already passed selection flags, run the non-interactive Crucible CLI command.

Otherwise run `npx --yes @kiyameh/crucible-cli` in the target project's own terminal so the person can use the keyboard menu (arrows, space, enter). With no subcommand, the menu lists `install`, `update`, `remove`, and `propose`. Install first asks Cursor / Claude / Other unless `--agent` or a lockfile `agentTarget` is already set. Install phases include config, tools, documentation, core, Concept, Design, Development, Stack (by technology, filterable), Content, Validation, Distribution. Empty phases are skipped. Optional rules: `clean-code` and `clean-workflow`. Context docs: one filterable list of `docs/context` files (`domain/filename`). Do not run that unflagged command from an agent session.

No skill installs unless selected or pulled as a dependency. Routers `project-context` and `style-context` always install. Unselected `docs/context` files are absent. GLOSSARY, adr, and specs are not part of this picker.

Overwrite policy: new items copy without a diff. Existing skills and rules preview (new/changed/unchanged, unified diff, one confirm) then overwrite only if accepted. Non-empty context docs are never overwritten; empty or missing selected docs are filled.

Third-party skills come from the official remote at the catalog pin (SHA, not a branch). Fetch failures are recorded in `crucible-lock.json` under `failed`; the CLI continues.

Non-interactive runs print `crucible-lock.json` to stdout. Interactive TTY runs print a short summary instead.

Done when the CLI exits 0 and `crucible-lock.json` exists at the target root.

## 3. Report

Read `crucible-lock.json`. Summarize installed skills, rules, and docs (kind, origin, pin, hash) and any `failed` third-party fetches.

Done when the user has that summary.
