**Distribution:** Publish the two CLIs to the public npm scope `@kiyameh`. Do not `npm publish` the workspace root or the Harness package. Git hosts source; npx git `#path:packages/cli` / `#path:packages/white-room` is fallback, not the default.

**CLI payload:** `files` are `dist` and `catalog`. `harnessRef` in the CLI `package.json` is the git pin for Harness content (`packages/harness` on the canonical remote). CLI releases bump only that package and tag `cli-v` plus the version.

**White Room payload:** `files` are `dist` and `tree`. Reinstall replaces `<target>/.crucible/` entirely.

**Root `prepare`:** Installs and builds both CLIs.
