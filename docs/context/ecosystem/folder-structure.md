**`cli/`:** Harness installer (TypeScript). Catalog, copy logic, and TUI live here.

**`template/`:** What gets installed into a consumer project (`agents/skills`, `agents/rules`, `docs`, `.crucible/`). Edit the harness here, not by treating `.cursor/` as the source of truth for shipping. Studio is copied only when the installer is told to install it.

**Root `package.json`:** npx git entry. npm ignores `#path:cli`; the bin points at `cli/dist/cli.js`.

**`docs/specs/`:** Feature specs and issues for this repo. **`docs/context/`:** conventions for agents working *on* Crucible.
