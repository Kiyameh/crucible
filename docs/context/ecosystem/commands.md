**This repo:** From `packages/cli` or `packages/white-room`: `npm test`, `npm run typecheck`, `npm run build`. Root `npm test` / `npm run typecheck` run both CLIs. `prepare` builds each CLI dist.

**Install harness:** `npx --yes @kiyameh/crucible-cli`. Local: `npx tsx src/cli.ts --target <project>` from `packages/cli`. Git: `npx --yes github:Kiyameh/crucible#path:packages/cli`.

**Install White Room:** `npx --yes @kiyameh/crucible-white-room`. Local: `npx tsx src/cli.ts --target <project>` from `packages/white-room`. Git: `npx --yes github:Kiyameh/crucible#path:packages/white-room`. Serve: `node .crucible/serve.mjs`. White Room does not start the server.

**No TTY:** Pass `--skills` and/or `--technologies` to Crucible CLI. Do not drive the keyboard menu. There is no Crucible CLI `--studio` flag.
