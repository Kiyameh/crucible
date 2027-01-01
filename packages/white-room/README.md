# @kiyameh/crucible-white-room

v1.0.0 · MIT · Node 20+ · bin `crucible-white-room`

White Room copies a static dashboard from `tree/` to `<project>/.crucible/`. White Room inspects skills, rules, and docs on disk. White Room does not install the harness. White Room does not write `crucible-lock.json`. The command does not start the server.

The chrome says **Crucible**. The product this package installs is White Room.

White Room works without a harness. The dashboard shows an empty inventory.

Reference: [`docs/site/white-room/`](../../docs/site/white-room/).

## Install

```bash
npx --yes @kiyameh/crucible-white-room
```

With target and profile:

```bash
npx --yes @kiyameh/crucible-white-room --target ./my-project --agent cursor
```

`--target` is the project. Default: cwd. `--agent` is `cursor`, `claude`, or `other`. If there is a TTY and no config, the CLI asks for the agent. If there is no TTY, no `--agent`, and no config, the CLI fails.

`--help` shows the USAGE. The install does not require git.

## Serve

The install does not open HTTP. Start the server afterwards:

```bash
node .crucible/serve.mjs
```

The server binds to `127.0.0.1`. Default port: 4320. `--port` wins over `CRUCIBLE_STUDIO_PORT`. If both are missing, the server uses 4320. If the port is taken, the process exits. The server does not pick another port.

```bash
node .crucible/serve.mjs --port 4500
node .crucible/serve.mjs --target /path/to/project
```

`--target` on serve is the project root. Without that flag, the server uses the parent of `.crucible/`.

Loopback only. There is no host flag.

## Reinstall

Each `install` replaces the `.crucible/` tree. The CLI deletes extra files.

The CLI keeps a valid `config.json` and the `memory/` directory. `--agent` on a reinstall resets the host overlay to the profile. If `config.json` is invalid, the CLI aborts before the replace.

## Sources

The user picks a source in the selector. Each source has its own inventory. White Room does not merge inventories.

- **host** — the repo that contains this `.crucible/`. Settings does not remove it.
- **user** — personal overlay (`~/.cursor`, `~/.claude`, or `~/.agents` according to the profile). Settings does not remove it.
- **linked** — other local clones. Settings adds and removes them.

## Panels

- **Skills** — map by memory categories. It does not use the CLI phases.
- **Rules** — `.md` / `.mdc` and the `CLAUDE.md` / `AGENTS.md` index.
- **Docs** — any `.md` under the `docsRoot`. Generic Markdown. There are no glossary, specs, or ADR buckets.
- **Settings** — Cursor / Claude / Other profile, roots, user source, linked, memory reset.

## Fallback git

```bash
npx --yes github:Kiyameh/crucible#path:packages/white-room
```

## Historical note

This dashboard previously lived in the harness CLI as Studio, with the `--studio` flag. That flag no longer exists. Use this package.

## License

MIT.
