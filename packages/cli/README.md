# @kiyameh/crucible-cli

v0.2.2 · MIT · Node 20+ · bin `crucible-cli`

Crucible CLI installs, updates, removes, and proposes changes to the agent harness. The harness contains skills, rules, and `docs/context`. The CLI copies that content into a project and leaves an inventory in `crucible-lock.json`.

The Harness is the content. White Room is another package. The CLI does not install White Room. The CLI does not touch `.crucible/`.

Requirements: Node 20+ and git. `propose` also requires authenticated `gh`.

Reference: [`docs/site/cli/`](../../docs/site/cli/).

## Usage

```bash
npx --yes @kiyameh/crucible-cli
```

With a TTY and no subcommand, the CLI opens a menu: `install`, `update`, `remove`, `propose`.

If there is no TTY, pass a command and its flags. `--yes` is only valid without a TTY.

The default destination is the current directory. Pass the destination with `--target`.

## install

The `install` command copies skills, rules, and docs to the destination. The CLI always adds the `project-context` and `style-context` routers. The CLI installs the selected skills with their dependencies. The CLI does not overwrite a `.md` that has content. The CLI shows a preview before overwriting existing skills and rules. A second `install` adds items. Unchecking an item does not delete it. That is `remove`.

TTY (wizard: agent, phases, stacks, optional rules, each `docs/context`):

```bash
npx --yes @kiyameh/crucible-cli install --target ./my-project
```

If there is no TTY, `install` requires at least one selection flag. If there is no lockfile, `--agent` is required. If there is overwrite or orphans to adopt, pass `--yes`:

```bash
npx --yes @kiyameh/crucible-cli install \
  --target ./my-project \
  --agent cursor \
  --skills implement,research \
  --technologies react,typescript \
  --rules clean-code \
  --docs ecosystem/tech-stack,styling/theme \
  --yes
```

`--docs` uses `domain/filename` with no `.md`. Example: `logic/fetching`.

## update

The `update` command refreshes managed skills and rules against the harness SHA and the catalog pins. The command does not touch docs. The command does update routers. On a TTY, the CLI preselects hash mismatches. `--all` selects only mismatches, not the entire inventory.

TTY:

```bash
npx --yes @kiyameh/crucible-cli update --target ./my-project
```

Without a TTY: `--skills` and/or `--rules` and/or `--all`, plus `--yes`:

```bash
npx --yes @kiyameh/crucible-cli update --all --yes --target ./my-project
```

If there is no lockfile with managed skills or rules, the command fails.

## remove

The `remove` command deletes managed skills and optional rules. The command does not remove routers. The command does not remove docs. The command does not remove `CLAUDE.md` or `AGENTS.md`. If a flag names a router, the CLI warns and skips it. `--all` selects the removable items, not the routers.

TTY (nothing preselected; asks for confirmation):

```bash
npx --yes @kiyameh/crucible-cli remove --target ./my-project
```

Without a TTY: `--skills` and/or `--rules` and/or `--all`, plus `--yes`:

```bash
npx --yes @kiyameh/crucible-cli remove --skills grill-me --yes --target ./my-project
```

Without a lockfile, the command fails.

## propose

The `propose` command opens a PR against `main` of the canonical harness. The command only copies `own` or `inspired` skills and rules that are on disk. The command excludes docs, third-party, `CLAUDE.md`, and `AGENTS.md`. The command does not mutate the consumer lockfile. The command requires `gh` on PATH and `gh auth status` OK. There is no `--all`.

TTY (lists own/inspired; marks `modified`; asks for confirmation):

```bash
npx --yes @kiyameh/crucible-cli propose --target ./my-project
```

Without a TTY: `--skills` and/or `--rules`, plus `--yes`:

```bash
npx --yes @kiyameh/crucible-cli propose --skills conceptualize --yes
```

## Global flags

| Flag | Function |
| --- | --- |
| `--target <dir>` | Target project. Default: cwd. |
| `--agent cursor\|claude\|other` | Destination layout. Without a TTY and without a lockfile, `install` requires it. If `--agent` does not match the lockfile, the CLI aborts. |
| `--source <dir>` | Local root of the Harness package. |
| `--catalog <path-or-url>` | Catalog JSON. Path or URL. |
| `-h`, `--help` | USAGE. Does not install. Does not require git. |
| `--yes` | Applies without preview. Only without a TTY. With a TTY, the CLI fails. |

Selection flags by command: `--skills`, `--technologies` (`install`), `--rules`, `--docs` (`install`), `--all` (`update` and `remove`).

## Destinations

`--agent` chooses the layout. The default is `cursor`.

| What | cursor | claude | other |
| --- | --- | --- | --- |
| Skills | `.cursor/skills/<path>/` | `.claude/skills/<name>/` | `.agents/skills/<path>/` |
| Rules | `.cursor/rules/<name>.mdc` | `.claude/rules/<name>.md` | `.agents/rules/<name>.md` |
| Index | — | block in `CLAUDE.md` | block in `AGENTS.md` |
| Docs | `docs/context/` | `docs/context/` | `docs/context/` |
| Lockfile | `crucible-lock.json` | same | same |

Cursor does not write an index. Claude and other do write an index. The CLI rewrites `.cursor/` pointers when copying to claude or other.

## Policy

- Routers always: `project-context` and `style-context`. `remove` does not remove them. `update` does refresh them.
- Skills: only the selected ones, plus the dependency closure. The CLI does not omit a dependency.
- Docs with content: the CLI does not overwrite them. The CLI copies an empty or missing doc if it is selected. `update` does not touch docs. `remove` does not remove docs. `propose` does not send docs.
- `propose` only `own` and `inspired`. Third-party stays out. `propose` uses `gh`.
- Third-party: fetch at the catalog pin, not HEAD. A failure goes to `failed[]`. The CLI continues with the rest.
- If the user cancels the wizard, the CLI writes nothing.
- If there is no TTY, `install` / `update` / `remove` print the lockfile as JSON. On a TTY, the CLI prints a short summary. `propose` prints the PR URL.

## Lockfile

Path: `<target>/crucible-lock.json`.

Fields:

- `catalogVersion` — version of the catalog used.
- `installerVersion` — version of this CLI.
- `sourceRevision` — harness SHA.
- `agentTarget` — `cursor`, `claude`, or `other`.
- `installed[]` — items: `kind`, `name`, `origin`, `dest`, `pin`, `contentHash`.
- `failed[]` — third-party with a fetch error.

`kind` is `skill`, `rule`, or `doc`. `origin` is `own`, `inspired_by`, or `third_party`. The hash is sha256 of the content.

## Fallback git

```bash
npx --yes github:Kiyameh/crucible#path:packages/cli
```

## License

MIT.
