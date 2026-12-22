**Runtime:** Node 20+ and git. ESM TypeScript (`strict`).

**CLI UI:** `@clack/prompts` for the TTY Client installer. Tests inject a wizard port; they must not load Clack.

**White Room:** Copies `packages/white-room/tree` into `<target>/.crucible/`. Serve with `node .crucible/serve.mjs` (Node 20, no extra install). Do not add an `app/` package.
