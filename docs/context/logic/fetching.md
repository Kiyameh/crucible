**Harness content:** Crucible CLI does not read harness files from its npm tarball. It resolves a local Harness root or sparse-checkouts `harnessRef.path` at `harnessRef.ref` (a git SHA). After fetch, that directory must contain `agents/skills` or the CLI throws before writing a lockfile.

**Catalog:** Bundled in the CLI package (`catalog/`). Remote fallback URL is the same file on `main` under `packages/cli/catalog/`. `--catalog` is a local/dev override.

**Install selection:** No always-on skill categories. Routers `project-context` and `style-context` always install. Unselected `docs/context` files are absent. Third-party skills are fetched from the official remote at the catalog pin (SHA). Failures go in lockfile `failed`; the CLI continues.

**Lockfile:** `crucible-lock.json` lists installed skills, rules, and docs (`kind`, `pin`, `contentHash`). White Room does not write one.
