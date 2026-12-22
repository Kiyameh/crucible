**Runner:** Root `npm test` runs both CLIs (`tsx --test` on each package `src/**/*.test.ts`). Use `node:assert/strict` and temp directories.

**Installer tests:** Drive `runSetup` / `runCli` with a fake wizard and fetcher. Do not spawn a TTY or assert Clack internals. White Room tests copy into a temp project; they do not call npm publish.
