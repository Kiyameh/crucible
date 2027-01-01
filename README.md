# Crucible

The Harness is not an app. It is files the agent reads.

Crucible CLI installs those files into a project. White Room copies a dashboard to `.crucible/`. The dashboard server listens on loopback. This monorepo contains the three products.

The CLI installs skills on request, plus their dependencies. The CLI always installs the routers. The CLI does not touch `.crucible/`. White Room does not write `crucible-lock.json`. The dashboard chrome says Crucible.

## Products

| Product | npm | bin | Writes | Does not write |
| --- | --- | --- | --- | --- |
| Harness | `@kiyameh/crucible-harness` (private) | — | nothing on the consumer | lockfile, `.crucible/` |
| Crucible CLI | `@kiyameh/crucible-cli` | `crucible-cli` | skills, rules, `docs/context`, `crucible-lock.json`, Claude/Other index | `.crucible/` |
| White Room | `@kiyameh/crucible-white-room` | `crucible-white-room` | `.crucible/` (`config.json`, `memory/`) | skills, rules, docs, lockfile |

The Harness package has no bin. The CLI fetches the harness by SHA.

## Requirements

- Node 20+
- git
- If you run `propose`, you need authenticated `gh`

## Install the harness

```bash
npx --yes @kiyameh/crucible-cli
```

On a TTY, the CLI opens a menu: `install`, `update`, `remove`, `propose`. If there is no TTY, pass a subcommand and flags.

## Install White Room

```bash
npx --yes @kiyameh/crucible-white-room
```

The install does not start the server.

```bash
node .crucible/serve.mjs
```

The process listens on `127.0.0.1:4320`.

## Destinations by `--agent`

Choose the layout with `--agent cursor|claude|other`. The default is `cursor`.

| | `cursor` | `claude` | `other` |
| --- | --- | --- | --- |
| Skills | `.cursor/skills/` | `.claude/skills/` | `.agents/skills/` |
| Rules | `.cursor/rules/` | `.claude/rules/` | `.agents/rules/` |
| Index | — | `CLAUDE.md` | `AGENTS.md` |
| Docs | `docs/context/` | `docs/context/` | `docs/context/` |
| Lockfile | `crucible-lock.json` | `crucible-lock.json` | `crucible-lock.json` |

## Monorepo layout

The root package `@kiyameh/crucible-workspace` is private. It has no bin.

```
packages/cli          Crucible CLI
packages/harness      Harness content
packages/white-room   White Room
```

`.cursor/` in this checkout is the local install. The harness source is `packages/harness`.

## Development

From the root:

```bash
npm test
npm run typecheck
```

Local CLI, from `packages/cli` or `packages/white-room`:

```bash
npx tsx src/cli.ts --target <project>
```

## Documentation

- [Crucible CLI](packages/cli/README.md)
- [Harness](packages/harness/README.md)
- [White Room](packages/white-room/README.md)
- Site: [docs/site/](docs/site/)

## License

MIT.
