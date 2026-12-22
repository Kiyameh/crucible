Status: draft

## Problem Statement

White Room inventories and serves harness files from hardcoded `.cursor/skills` and `.cursor/rules`. Crucible CLI already writes `cursor`, `claude`, or `other` dests. A Claude or Other project opens the dashboard and sees an empty map. Reinstall replaces all of `.crucible/`, so any dashboard config in that folder would vanish unless the copy step preserves it. The White Room CLI has no TTY wizard and no `--agent`.

This spec requires the White Room copy CLI and shipped `serve.mjs` / `read-inventory.mjs` seams. It requires CLI `agentTarget` on `crucible-lock.json` as a hint only. It does not change Crucible CLI dests, rewrite, or lockfile writes.

## Solution

White Room becomes a **reader with a layout overlay**. Install asks which agent profile to read (`cursor`, `claude`, `other`) via Clack, the same three options as Crucible CLI. That choice fills default roots. The overlay lives at `.crucible/config.json`. A reinstall copies the dashboard tree and **writes that file back**.

Serve and `/api/file` use the **active project** in that config: `skillsRoot`, `rulesRoot`, `docsRoot`, `skillsLayout`. Flat Claude skills take phase from `SKILL.md` `metadata.category`. The Settings page edits the same JSON. The CLI lockfile is never written by White Room. A profile that disagrees with `lockfile.agentTarget` aborts before disk writes (install) or refuses save (Settings).

The config lists `projects[]` and `activeProjectId` from day one. This phase uses a single project whose disk root is the serve `--target` (parent of `.crucible/`). Switching extra repos is out of scope; the shape stays so a later spec can add `root` / `label` and more entries.

## User Stories

1. As a project owner in a TTY, I want White Room to offer Cursor, Claude, or Other before it copies, so that the dashboard reads the same layout the CLI writes.
2. As a project owner, I want `--agent cursor|claude|other` to skip that selector, so that I can script a TTY session.
3. As an agent or CI job, I want non-TTY install without `--agent` and without an existing config to fail, so that White Room does not guess a layout.
4. As a Cursor user, I want defaults `.cursor/skills` (nested) and `.cursor/rules`, so that current dashboards keep working.
5. As a Claude Code user, I want defaults `.claude/skills` (flat) and `.claude/rules`, so that the map is not empty on a CLI Claude install.
6. As an Other-agent user, I want defaults `.agents/skills` (nested) and `.agents/rules`, so that Codex-style trees show up.
7. As a project owner, I want `docs` to stay the docs root unless I change it in Settings, so that context docs do not move with the agent profile.
8. As a project owner, I want those defaults stored in `.crucible/config.json`, so that serve does not re-ask.
9. As a project owner who reinstalls White Room, I want that config file kept, so that custom roots survive a tree replace.
10. As a project owner who reinstalls with `--agent` different from the stored profile, I want roots reset to that profile’s defaults, so that a flag is an explicit layout change.
11. As a project owner who cancels the Clack selector, I want `.crucible/` left untouched, so that a cancel is not a wipe.
12. As a project owner with `crucible-lock.json` `agentTarget`, I want that value preselected in TTY when there is no config, so that I do not pick the wrong profile by habit.
13. As a project owner, I want the lockfile never to be the silent non-TTY default, so that CI cannot install a dashboard layout without `--agent` or an existing config.
14. As a project owner whose `--agent` or chosen profile disagrees with `lockfile.agentTarget`, I want install to abort before copy, so that the dashboard does not point at a different tree than the managed harness.
15. As a project owner with no lockfile, I want install to succeed, so that I can still open White Room first.
16. As a project owner with a missing `agentTarget` field, I want the lockfile hint to be `cursor`, so that legacy lockfiles match the CLI.
17. As a project owner, I want serve to inventory the active project’s `skillsRoot` / `rulesRoot` / `docsRoot`, so that `/api/inventory` matches disk.
18. As a project owner on a flat Claude tree, I want skill phase from `metadata.category`, so that the map still groups by phase without folders.
19. As a project owner, I want `/api/file` to allow only those configured roots, so that a custom skills dir is readable and `.env` is not.
20. As a project owner, I want rules listed from `.md` and `.mdc` under `rulesRoot`, so that Claude/Other `.md` rules appear.
21. As a project owner, I want rule scope (`always` / `glob` / unscoped) only when frontmatter supplies it, so that YAML-stripped rules are not labeled as Cursor always-on.
22. As a project owner, I want a Settings page that edits the active project overlay, so that I can change roots without a reinstall.
23. As a project owner, I want Settings to refuse saving a profile that disagrees with `lockfile.agentTarget`, so that the UI cannot bypass the install abort.
24. As a project owner of an old `.crucible/` with no config file, I want serve to use cursor defaults, so that 0.1.0 installs keep opening.
25. As a developer of White Room, I want Clack behind the same injectable wizard port pattern as Crucible CLI, so that tests do not spawn a TTY.
26. As a developer of White Room, I want tests to assert preserve, `--agent` override, lockfile mismatch, and no HTTP listen on the install CLI, so that copy stays a disk seam.
27. As a future multi-repo dashboard, I want `projects[]` and `activeProjectId` in the file now, so that a later spec adds repos without a schema break.

## Implementation Decisions

- Public seams: White Room `parseArgs` / `runCli` (copy + config), shipped `readInventory` and `serve.mjs` (read config), Settings HTTP that reads and writes the same file. White Room does not write `crucible-lock.json`. Chrome product label stays `Crucible`.
- Flags: `--target` (default cwd), `--agent cursor|claude|other`, `--help` / `-h`. No `--yes`. Unknown `--agent` throws before wizard or copy.
- Profile type matches CLI: `AgentTarget = "cursor" | "claude" | "other"`.
- Config path: `<target>/.crucible/config.json`. The shipped `tree/` does not include this file. Serve treats a missing file as cursor defaults (legacy). Invalid JSON or a document that fails the shape below throws on install (before copy when preserving) and is a 500 on inventory/Settings GET.
- Config shape:

```ts
type SkillsLayout = "nested" | "flat";

type WhiteRoomProject = {
  id: string;
  profile: "cursor" | "claude" | "other";
  skillsRoot: string; // posix, relative to the project disk root
  rulesRoot: string;
  docsRoot: string;
  skillsLayout: SkillsLayout;
  indexFile?: string; // "CLAUDE.md" | "AGENTS.md" when the profile has an index
};

type WhiteRoomConfig = {
  version: 1;
  activeProjectId: string;
  projects: WhiteRoomProject[];
};
```

- `activeProjectId` must equal some `projects[].id`. This phase writes exactly one project, `id: "local"`. Extra array entries are ignored except for that lookup. This phase does not store or honor a per-project filesystem `root`; disk root is serve `--target` / parent of `.crucible/`. A later spec may add `root` and `label` on `WhiteRoomProject`.
- Profile defaults (posix):

| profile | skillsRoot | rulesRoot | docsRoot | skillsLayout | indexFile |
| --- | --- | --- | --- | --- | --- |
| cursor | `.cursor/skills` | `.cursor/rules` | `docs` | nested | omitted |
| claude | `.claude/skills` | `.claude/rules` | `docs` | flat | `CLAUDE.md` |
| other | `.agents/skills` | `.agents/rules` | `docs` | nested | `AGENTS.md` |

- Roots are relative posix paths. They must not be absolute, must not contain `..`, and must not be empty. Settings and install reject those writes.
- Resolve profile, then abort if `crucible-lock.json` exists, parses, has a resolvable `agentTarget` (missing field ⇒ `cursor`), and that value ≠ the resolved profile. Missing lockfile is not an error. Invalid lockfile still throws (same as inventory today).
- Resolve order for **install**:
  1. `--agent` if passed.
  2. Else existing valid config’s active project `profile` (skip Clack; keep overlay unless step 1 applies).
  3. Else TTY: Clack `selectAgent`. Options, labels, and hints match Crucible CLI (`Cursor` / `.cursor/skills and .mdc rules`; `Claude Code` / `flat .claude/skills and CLAUDE.md`; `Other` / `.agents/skills and AGENTS.md`). Initial value is `lockfile.agentTarget` when the lockfile exists (missing field ⇒ `cursor`).
  4. Else non-TTY: throw (need `--agent` or an existing config). The lockfile never fills this branch.
- `--agent` with an existing config **replaces** the active project overlay with that profile’s defaults (custom roots discarded).
- Existing config and no `--agent`: no Clack; overlay bytes restored after copy (preserve).
- Clack cancel: process exits non-zero, **no** `rm`/`cp` of `.crucible/`.
- Copy order after a resolved profile (and lockfile check):
  1. Read existing config from dest if present and valid (needed for preserve).
  2. Replace `<target>/.crucible/` with the shipped tree (same full replace as today).
  3. Write config: preserved overlay, or new defaults for the resolved profile (`id: "local"`, `activeProjectId: "local"`, `version: 1`).
- Wizard UI is an injected port. Production adapter uses `@clack/prompts` in the White Room package. Tests inject a fake `selectAgent`. Do not spawn a real TTY.
- `readInventory(projectRoot)` loads config (or cursor defaults). Skills: walk `skillsRoot` for `SKILL.md`. Nested layout: phase = first path segment under `skillsRoot`; technology = second segment when phase is `stack`. Flat layout: phase = `metadata.category` (or existing frontmatter `category`) when present; else `unknown`; no technology from path. Lockfile join by skill `name` is unchanged. Rules: `.md` / `.mdc` files in `rulesRoot`. `alwaysApply` / `globs` / scope only from frontmatter when present; otherwise unscoped. Docs still under `docsRoot` with the current glossary/specs/context/adr layout. Missing roots stay empty lists.
- `GET /api/file?path=` allows posix prefixes `skillsRoot`, `rulesRoot`, and `docsRoot` from the active project (plus the same escape/403/404 rules as today). It does not hardcode `.cursor/`.
- Settings: a chrome page that loads and saves the active `WhiteRoomProject`. GET returns the parsed config (or cursor defaults materialized in memory; save persists a real file). PUT/PATCH writes the file. Changing `profile` reapplies that profile’s default roots, layout, and `indexFile`. Save that would disagree with `lockfile.agentTarget` is rejected (no write). Custom roots with the **same** profile are allowed.
- `indexFile` is recorded for later chrome; this phase does not require a dedicated index viewer.
- Help text names `--target`, `--agent`, copy into `.crucible/`, config preserve, and that the command does not start the server.

## Testing Decisions

- Install tests drive `runCli` with a fake wizard and temp `--target`. They do not call `listen`. They do not call npm publish.
- Assert: first TTY-style run with fake `selectAgent: claude` writes `.crucible/config.json` with claude defaults and copies `serve.mjs`. Cursor fake write still uses `.cursor/` defaults.
- Assert: second run without `--agent` and without calling `selectAgent` restores the previous overlay after replace (an extra file in old `.crucible/` is gone; `config.json` roots unchanged).
- Assert: `--agent other` on a cursor config rewrites other defaults.
- Assert: Clack cancel (fake `{ cancelled: true }`) leaves dest without `.crucible/` if it was absent, and leaves an existing `.crucible/` unchanged.
- Assert: non-interactive argv (no TTY / wizard not used) without `--agent` and without config throws; dest unchanged.
- Assert: `--agent claude` with lockfile `agentTarget: "cursor"` throws; dest unchanged. Missing lockfile succeeds. Lockfile without `agentTarget` plus `--agent claude` throws (hint is cursor).
- Assert: White Room does not write `crucible-lock.json`.
- Inventory/serve tests: fixture with `.claude/skills/<name>/SKILL.md` and `metadata.category`; config claude/flat; map/inventory phase is that category, not `unknown` from a missing folder. File API allows `.claude/skills/...` and 403 on `.cursor/skills/...` when those are not the configured roots. Rules `.md` without YAML are unscoped.
- Missing config: inventory uses `.cursor/` roots (legacy).
- Invalid config JSON throws from install preserve path; serve inventory is 500.
- Prior art: White Room `install-white-room.test.ts`, CLI `clack-wizard` option copy, `agent-target.ts` dests.

## Out of Scope

- Installing or rewriting the harness. Crucible CLI remains the writer.
- Writing or changing `crucible-lock.json`.
- Migrating a CLI `agentTarget` from one value to another.
- Scanning several skill roots in one inventory (no mixed `.cursor` + `.claude` map).
- Multiple dashboard projects: adding `root` / `label`, a project switcher, or serving a repo that is not the parent of `.crucible/`.
- White Room starting the HTTP server from its CLI.
- Renaming chrome to White Room.
- A fourth agent target (Copilot `.github/skills`, Devin, Cursor Cloud as a separate profile).
- Changing `docs/context` dests or Harness git sources.
- Inventing Cursor YAML on Claude/Other rule files.

## Further Notes

- Seam for install: resolve profile → abort on lockfile mismatch → replace tree → write config. Wizard runs only in the resolve step, before `rm`.
- Seam for runtime: `config.json` → active project → `readInventory` and file allowlist. Settings is another writer of the same file, not a second schema.
- Trade-off: preserving config inside `.crucible/` matches “dashboard state lives with the dashboard,” at the cost of a copy-step exception to full replace. The exception is one file, restored after `cp`.
- Trade-off: `projects[]` now is a small JSON tax so multi-repo does not migrate a flat object later.
- Trade-off: lockfile mismatch abort keeps one harness layout per repo. Settings cannot outrun the CLI dests when a lockfile exists. No lockfile: any profile is allowed (dashboard-only install).
- Assumption: first-party `metadata.category` is present on shipped skills (CLI catalog already requires it). Flat inventory uses that field.
- Assumption: Clack option strings stay aligned with `packages/cli/src/cli/clack-wizard.ts` `selectAgent` until a later copy-tweak; White Room may duplicate the three options, not import the CLI package.
- `cli-agent-targets` left White Room on `.cursor/` HTTP. This spec supersedes that White Room clause.

## Comments

- 2026-12-22: Captured from conceptualize. Settled: preserve `.crucible/config.json`; Clack wizard; `projects[]` + `activeProjectId`; `--agent` > config > Clack; lockfile is TTY hint only; mismatch aborts; multi-repo later.
- 2026-12-22: Multi-repo / user source is specified in `docs/specs/white-room-multi-repo/spec.md`. That spec supersedes the “later spec” clause in Out of Scope.
