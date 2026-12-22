**`packages/client`:** Harness installer (TypeScript). Catalog, copy logic, and TUI live here. Public npm name `@kiyameh/crucible`, bin `crucible`. Does not ship harness files.

**`packages/harness`:** What the Client fetches and installs (`agents/skills`, `agents/rules`, `docs`). Edit the harness here, not by treating `.cursor/` as the source of truth for shipping. Private; not published. No bin.

**`packages/white-room`:** Dashboard CLI plus shipped tree under `tree/`. Public npm name `@kiyameh/crucible-white-room`, bin `crucible-white-room`. Copies `tree/` to `<target>/.crucible/`. Do not add an `app/` package.

**Root `package.json`:** Private workspace (`@kiyameh/crucible-workspace`). No product bin. Not published.

**`docs/specs/`:** Feature specs and issues for this repo. **`docs/context/`:** conventions for agents working *on* Crucible.
