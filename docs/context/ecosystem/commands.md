**CLI package:** From `cli/`: `npm test`, `npm run typecheck`, `npm run build`. `prepare` builds dist.

**Install a harness:** Consumer: `npx --yes github:Kiyameh/crucible#path:cli`. Local checkout: `npx tsx src/cli.ts --target <project>` from `cli/`.

**No TTY:** Pass `--skills` and/or `--technologies`. Add `--studio` to copy Harness Studio. `--yes` does not install Studio. Do not drive the keyboard menu from an agent session.
