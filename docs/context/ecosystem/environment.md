**Required on PATH:** `node` (>=20) and `git`. No `.env` for either CLI.

**CLI source order:** `--source`, then `CRUCIBLE_SOURCE`, then sibling `packages/harness` in this workspace, then git fetch of `harnessRef` (`remote`, `ref`, `path`). `--source` is the Harness package root (the directory that contains `agents/skills`).

**White Room:** No source override and no lockfile. It copies the tree shipped in its own package.
