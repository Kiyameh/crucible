**This repo:** Four packages under `packages/`. Root is the workspace only.

**`packages/cli`:** Crucible CLI (TypeScript). Catalog, copy logic, TUI, and `harnessRef` live here. Public npm payload is `dist` + `catalog`. Does not ship harness files or the dashboard tree.

**`packages/harness`:** Shipped content: `agents/skills`, `agents/rules`, `docs`. Edit shipping skills here, not in this checkout’s `.cursor/`. Private; no bin.

**`packages/white-room`:** Dashboard CLI plus shipped tree under `tree/`. Copies `tree/` onto `<target>/.crucible/`. Do not add an `app/` package.

**`packages/web`:** Astro Starlight docs site. Canonical docs content lives here. `docs/site/` is draft markdown, not the site.

**Consumer project after install:** Crucible CLI writes `.cursor/skills`, `.cursor/rules`, `docs/`, and `crucible-lock.json`. White Room writes only `.crucible/`. Inventory still reads `.cursor/*`, `docs`, and an optional lockfile.

**`docs/specs/`:** Feature specs for this repo. **`docs/context/`:** conventions for agents working *on* Crucible.
