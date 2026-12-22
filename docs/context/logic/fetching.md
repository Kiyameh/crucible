**Harness content:** Crucible CLI does not read harness files from its npm tarball. It resolves a local Harness root or sparse-checkouts `harnessRef.path`. After fetch, that directory must contain `agents/skills` or the CLI throws before writing a lockfile.

**Catalog:** Bundled in the CLI package (`catalog/`). Remote fallback URL is the same file on `main` under `packages/cli/catalog/`. `--catalog` is a local/dev override.

**Third-party skills:** Fetched from the official remote at the catalog pin (SHA). Failures go in lockfile `failed`; the CLI continues.
