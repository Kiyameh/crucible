**Three products, one git repo:** Crucible CLI installs a harness. Harness is the content the CLI fetches by pin. White Room installs the local dashboard. Treat them as separate products: a harness install never copies `.crucible/`; a White Room install never writes skills, rules, docs, or `crucible-lock.json`.

**Workspace root:** Private (`@kiyameh/crucible-workspace`). No product bin. Not an npx entry. Do not send consumers to the repo root or to `#path:cli` without the `packages/` prefix.

**Canonical remote:** [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible). Do not treat a fork or a local path as the public install source unless the user says so.

**Public names:** Crucible CLI is `@kiyameh/crucible-cli` (bin `crucible-cli`). White Room is `@kiyameh/crucible-white-room` (bin `crucible-white-room`). Harness (`@kiyameh/crucible-harness`) stays private and unpublished.

**Default install:** `npx --yes @kiyameh/crucible-cli` and `npx --yes @kiyameh/crucible-white-room`. Git fallback is `#path:packages/cli` and `#path:packages/white-room` for unreleased SHAs.
