---
title: "Reference"
description: "Flags, USAGE, --source, --catalog, and harnessRef."
sidebar:
  order: 9
---

Bin: `crucible-cli`. Package: `@kiyameh/crucible-cli`. Node `>=20`. MIT.

```bash
npx --yes @kiyameh/crucible-cli --help
```

The TUI and help are in English.

## USAGE (commands)

```
Usage: crucible-cli [command] [options]

Commands:
  install                 Install the harness into a project
  update                  Refresh installed skills and rules
  remove                  Remove installed skills and optional rules
  propose                 Open a GitHub PR with local own/inspired edits
```

Without a TTY, pass a command and its flags. `--yes` applies with no preview and is valid only without a TTY.

## Global flags

| Flag | Effect |
| --- | --- |
| `--target <dir>` | Target project. Default: cwd. |
| `--agent cursor\|claude\|other` | Layout. Aborts if it does not match the lockfile. |
| `--source <dir>` | Local Harness package root. |
| `--catalog <path-or-url>` | Catalog JSON. Path or URL. |
| `-h`, `--help` | USAGE. Does not install. |
| `--yes` | No TTY: apply with no preview. |

## Flags by command

| Flag | install | update | remove | propose |
| --- | --- | --- | --- | --- |
| `--skills <csv>` | yes | yes | yes | yes |
| `--technologies <csv>` | yes | — | — | — |
| `--rules <csv>` | yes | yes | yes | yes |
| `--docs <csv>` | yes | — | — | — |
| `--all` | — | mismatches | removable except routers | — |

`--all` with no command does not imply `install`.

With no subcommand and no TTY, `--skills|--technologies|--rules|--docs` trigger `install`.

## Harness source

Order:

1. `--source <dir>`
2. `CRUCIBLE_SOURCE` variable (development override)
3. Sibling `packages/harness` if the checkout is the monorepo
4. Git clone of `harnessRef`

`harnessRef` lives in the CLI `package.json`:

- `remote`: `https://github.com/Kiyameh/crucible.git`
- `path`: `packages/harness`
- `ref`: 40-hex SHA (pin, not `main`)

The CLI does not embed the harness in the tarball. It sparse-checkouts `packages/harness` at that SHA.

## Catalog

Default: embedded JSON `catalog/crucible-catalog.json`. If missing, URL:

`https://raw.githubusercontent.com/Kiyameh/crucible/main/packages/cli/catalog/crucible-catalog.json`

`--catalog` overrides that resolution.

## CLI git fallback

If you do not use the npm package:

```bash
npx --yes github:Kiyameh/crucible#path:packages/cli
```

From the monorepo:

```bash
npx tsx src/cli.ts --target <project>
```

Run that from `packages/cli`.

## Posix destinations

Skills, rules, and docs are written with posix paths relative to `--target`. A path that escapes the root aborts.

Next: [Get started](/cli/get-started) · [Agent targets](/cli/agent-targets)
