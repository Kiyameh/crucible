# Crucible

Crucible is an AI harness for projects, plus two tools to install it and inspect it.

- **The harness:** skills, rules, and docs the agent uses in your repo.
- **Crucible CLI:** installs, updates, removes, and proposes changes to that harness.
- **White Room:** a local dashboard to explore it.

You need **Node 20+** and **git**. `propose` also needs authenticated **gh**.

---

## The harness

It is not an app. It is files the agent reads.

After install, the project gets:

| What | Where (Cursor) | Where (Claude Code) | Where (other) |
| --- | --- | --- | --- |
| Skills | `.cursor/skills/` | `.claude/skills/` | `.agents/skills/` |
| Rules | `.cursor/rules/` | `.claude/rules/` | `.agents/rules/` |
| Docs | `docs/` | `docs/` | `docs/` |
| Inventory | `crucible-lock.json` | same | same |

Pick the destination with `--agent cursor|claude|other`. Default is Cursor. Claude and Other also write a block into `CLAUDE.md` or `AGENTS.md`.

The lockfile records installer version, harness SHA, agent target, and a hash per item. White Room does not touch it.

### Skills

Each skill is a procedure (`SKILL.md`, sometimes plus references). You pick what you want; they install with their dependencies.

They follow **project phases**, in this order:

| Phase | What it is for | Examples |
| --- | --- | --- |
| 1. **concept** | Conceptualize: clarify the idea and capture it in docs | `conceptualize`, `research`, `to-spec`, `to-context`, `to-knowledge` |
| 2. **design** | Design the project: domain and interface | `domain-modeling`, `design-interface` |
| 3. **config** | Bootstrap the project and its configuration | `setup-harness`, `validate-harness` |
| 4. **development** | Implement: the coding workflow | `implement`, `diagnose`, `code-review`, `triage`, `retro` |
| 5. **validation** | Validate code and quality | code quality, tests, accessibility |
| 6. **distribution** | Ship and store the code | commit, branches, patch/minor, `update-npm` |

The rest are **transversal**: they are not sequential; you use them at any time.

| Category | What it is for | Examples |
| --- | --- | --- |
| **core** | Baseline conventions | naming, tests, a11y, web design |
| **documentation** | Where each kind of doc lives | `context-store`, `knowledge-store`, `specs-store`, `handoff` |
| **tools** | One-off helpers | `grill-me`, web research, writing styles |
| **stack** | Technology skills | pick by stack, not one by one |

Catalog stacks: Astro, CSS, Firebase, MongoDB, Next, React, Tailwind, TypeScript, Vercel.

### Rules

Two **routers** always install:

- `project-context` — sends the agent to `docs/context/` (ecosystem, logic, interface, DX).
- `style-context` — sends it to `docs/context/styling/` (theme, layout, components, content).

If a context file is missing or empty, the agent does not invent rules: it continues with what exists.

Optional:

- `clean-code` — clean-code principles.
- `clean-workflow` — how the agent should work (read first, small edits, do not assume).

Routers cannot be removed with `remove`.

### Docs

Three stores. The CLI only copies **context** files you select; glossary, ADRs, and specs are created by the agent when needed.

**Context** (`docs/context/`): conventions for *this* project. Fixed files:

- `ecosystem/` — repo, commands, stack, folders, render, deploy, environment
- `logic/` — model, fetching, auth, errors
- `interface/` — design system, assets, routing, i18n, responsive, performance
- `dx/` — validation, tests, observability, the harness itself
- `styling/` — theme, layout, components, content

Unselected files are not copied. If a `.md` already has content, the installer **does not overwrite it**.

**Knowledge** (`docs/GLOSSARY.md`, `docs/adr/`): domain vocabulary and architecture decisions.

**Specs** (`docs/specs/`): one folder per feature (`spec.md` + numbered issues). `_inbox/` holds unassigned tickets.

---

## Crucible CLI

Installs the harness into a project.

```bash
npx --yes @kiyameh/crucible-cli
```

On an interactive TTY with no subcommand, you get a menu: install, update, remove, propose.

In CI or without a TTY, pass a command and flags. `--yes` is valid **only** without a TTY (applies with no preview).

### install

Pick agent, skills by phase, stacks, optional rules, and each context file.

- Routers always install.
- There are no always-on skill categories: unmarked skills are not installed.
- Selected skills + dependencies.
- Existing skills and rules: preview before overwrite.
- Context files with content: not overwritten.

```bash
npx --yes @kiyameh/crucible-cli install --target ./my-project

# Without a TTY
npx --yes @kiyameh/crucible-cli install \
  --agent cursor \
  --skills implement,research \
  --technologies react,typescript \
  --rules clean-code,clean-workflow \
  --docs ecosystem/tech-stack,styling/theme \
  --yes \
  --target ./my-project
```

`--docs` uses `domain/filename` with no `.md` (for example `logic/fetching`).

Other options: `--source` (local harness tree), `--catalog` (local JSON or URL).

### update

Refreshes installed skills and rules against the SHA and catalog pins. **Does not touch docs.** Routers can be updated.

On a TTY, hash mismatches are preselected. Without a TTY: `--skills` and/or `--rules` and/or `--all`, plus `--yes`. `--all` is only outdated items, not the whole inventory.

```bash
npx --yes @kiyameh/crucible-cli update --target ./my-project
npx --yes @kiyameh/crucible-cli update --all --yes --target ./my-project
```

### remove

Deletes managed skills and optional rules. Does not remove routers or docs.

Without a TTY: `--skills` and/or `--rules` and/or `--all`, plus `--yes`. `--all` is every removable item except routers.

```bash
npx --yes @kiyameh/crucible-cli remove --skills grill-me --yes --target ./my-project
```

### propose

If you edited **own** or **inspired** skills in the project, this copies those changes onto the canonical harness tree and opens **one** PR against `main`. Out of scope: docs and third-party skills.

Requires `gh` on PATH and an authenticated session.

```bash
npx --yes @kiyameh/crucible-cli propose --target ./my-project
npx --yes @kiyameh/crucible-cli propose --skills conceptualize --yes
```

`--help` lists flags and the finer points.

---

## White Room

A static dashboard in `.crucible/`. The harness CLI **does not** install it.

```bash
npx --yes @kiyameh/crucible-white-room
npx --yes @kiyameh/crucible-white-room --target ./my-project --agent cursor
```

Reinstall replaces the whole `.crucible/` folder and rewrites `config.json`. A valid existing config is kept; `--agent` can reset the host profile.

This **does not** start the server:

```bash
node .crucible/serve.mjs
```

It binds `127.0.0.1` only. Default port: **4320**.

```bash
node .crucible/serve.mjs --port 4500
node .crucible/serve.mjs --target /path/to/project
```

`--port` wins over `CRUCIBLE_STUDIO_PORT`. If the port is taken, the process exits; it does not pick another.

### What you see

A **source** selector (top left). Each source has its own inventory; they are not merged.

- **host** — the repo that contains this `.crucible/`. Cannot be removed.
- **user** — personal skills (`~/.cursor`, `~/.claude`, or `~/.agents` by profile). You can change the path. Cannot be removed.
- **linked** — other local clones. Add and remove them in Settings.

Panels:

- **Skills** — map by phase / transversal / stack, dependencies, search, local votes.
- **Rules** — files, mode (always / glob / manual), and full text.
- **Docs** — glossary, context, specs, and ADRs.
- **Settings** — sources, profile (Cursor / Claude / Other), skills/rules/docs roots, nested or flat layout.

Light / dark / system theme. All of this lives in `.crucible/config.json`.

---

## This repo

Monorepo: `packages/cli`, `packages/harness`, `packages/white-room`.

The shipped harness lives in `packages/harness`. `.cursor/` in this checkout is the local install, not the source of truth for publishing.

```bash
npm test
npm run typecheck
```

Local CLI:

```bash
npx tsx src/cli.ts --target <project>   # from packages/cli or packages/white-room
```

Packages: `@kiyameh/crucible-cli` and `@kiyameh/crucible-white-room` (MIT).
