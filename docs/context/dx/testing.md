**Runner:** Root `npm test` runs both CLIs (`tsx --test` on each package `src/**/*.test.ts`). Use `node:assert/strict` and temp directories.

**CLI tests:** Drive `runSetup` / `runCli` with a fake wizard, fake preview port, and fetcher. Do not spawn a TTY or assert Clack internals. Fail if `--studio` is parsed or if a harness install writes `.crucible/`.

**White Room tests:** Copy into a temp project. Assert full replace, no lockfile, no HTTP listen on the CLI. Do not call npm publish.
