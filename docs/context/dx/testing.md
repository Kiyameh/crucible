**Runner:** `npm --prefix cli test` (`tsx --test` on `cli/src/**/*.test.ts`). Use `node:assert/strict` and temp directories.

**Installer tests:** Drive `runSetup` / `runCli` with a fake wizard and fetcher. Do not spawn a TTY or assert Clack internals.
