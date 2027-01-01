**This repo:** From `packages/cli` or `packages/white-room`: `npm test`, `npm run typecheck`, `npm run build`. Root `npm test` / `npm run typecheck` run both CLIs. `prepare` builds each CLI dist.

**Install harness:** `npx --yes @kiyameh/crucible-cli`. Local: `npx tsx src/cli.ts --target <project>` from `packages/cli`. Git: `npx --yes github:Kiyameh/crucible#path:packages/cli`.

**Install White Room:** `npx --yes @kiyameh/crucible-white-room`. Local: `npx tsx src/cli.ts --target <project>` from `packages/white-room`. Git: `npx --yes github:Kiyameh/crucible#path:packages/white-room`. Serve: `node .crucible/serve.mjs`. White Room does not start the server.

**No TTY:** Pass at least one of `--skills`, `--technologies`, `--rules`, or `--docs` to Crucible CLI. Add `--yes` only to overwrite existing skills/rules (invalid on a TTY). Do not drive the keyboard menu. There is no Crucible CLI `--studio` flag.

**Docs site:** From repo root: `npm run web`, `npm run web:build`. Or npm scripts inside `packages/web`.
