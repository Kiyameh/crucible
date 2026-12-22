**Packages:** From `packages/client` or `packages/white-room`: `npm test`, `npm run typecheck`, `npm run build`. Root `npm test` / `npm run typecheck` run both CLIs. `prepare` builds each CLI dist.

**Install a harness:** Consumer: `npx --yes @kiyameh/crucible`. Local checkout: `npx tsx src/cli.ts --target <project>` from `packages/client`. Git fallback: `npx --yes github:Kiyameh/crucible#path:packages/client`.

**Install White Room:** Consumer: `npx --yes @kiyameh/crucible-white-room`. Local checkout: `npx tsx src/cli.ts --target <project>` from `packages/white-room`. Serve: `node .crucible/serve.mjs`. Git fallback: `npx --yes github:Kiyameh/crucible#path:packages/white-room`.

**No TTY:** Pass `--skills` and/or `--technologies` to the Client. Do not drive the keyboard menu from an agent session. Dashboard is a separate White Room command, not a Client flag.
