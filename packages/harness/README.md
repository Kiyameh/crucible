# @kiyameh/crucible-harness

v0.1.0 · MIT · `private` · no bin

It is not an app. It is files the agent reads.

The package stores skills, rules, and `docs/context` templates. Crucible CLI (`@kiyameh/crucible-cli`) copies that content into a project. White Room inspects the disk. This package has no CLI. There is no public npm of the content.

Install the harness:

```bash
npx --yes @kiyameh/crucible-cli
```

The CLI pins this tree with a SHA (`harnessRef` in `packages/cli/package.json`).

Reference: [`docs/site/harness/`](../../docs/site/harness/).

## Phases

Six phases, in this conceptual order:

| Phase | What it is for |
| --- | --- |
| 1. concept | Turn the idea into docs |
| 2. design | Domain and interface |
| 3. config | Harness bootstrap |
| 4. development | Implement |
| 5. validation | Quality |
| 6. distribution | Git and release |

Transversal (they are not a sequence):

- **core** — baseline conventions
- **documentation** — where each kind of doc lives
- **tools** — one-off helpers
- **stack** — skills by technology

The CLI wizard uses a different order (config, tools, documentation, core first). The wizard skips empty phases.

## Rules

The CLI always installs two routers:

- `project-context` — points to `docs/context/` (ecosystem, logic, interface, dx).
- `style-context` — points to `docs/context/styling/` (theme, layout, components, content).

If a context file is missing or empty, the agent does not invent the convention. The agent continues with the rest.

Optional rules: `clean-code`, `clean-workflow`. `remove` does not remove the routers.

## Layout of this folder

```
packages/harness/
  agents/skills/     # 51 skills first-party
  agents/rules/      # routers and optional rules
  docs/context/      # empty templates
```

The CLI writes the destination according to `--agent` (`cursor`, `claude`, `other`). The CLI always writes docs to `docs/context/`. The CLI writes the lockfile. This package does not generate it.

The `docs/context/` templates are empty on purpose. The CLI creates the slot when it copies a selected template. The CLI does not copy `docs/GLOSSARY.md`, `docs/adr/`, or `docs/specs/`.

## Catalog

87 skills: 51 first-party in this tree, 36 third-party. The CLI fetches third-party skills at the catalog pin.

Stacks (the CLI installs them with `--technologies`):

Astro, CSS, Firebase, MongoDB, Next, React, Tailwind, TypeScript, Vercel.

The CLI installs only the selected skills, plus their dependencies. Origins: `own`, `inspired_by`, `third_party`.

## Edit

In this checkout, `.cursor/` is a local install. It is not the source.

To change the harness, edit `packages/harness`. Do not edit this repo's `.cursor/` to publish.

## Contribute

From a consumer project, `propose` opens a PR against `main`. The command only sends `own` or `inspired` skills and rules. Docs and third-party stay out. `propose` requires `gh`.

```bash
npx --yes @kiyameh/crucible-cli propose --target ./my-project
```

## License

MIT.
