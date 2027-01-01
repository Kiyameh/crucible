**Runtime:** Node 20+ and git. ESM TypeScript (`strict`) in Crucible CLI and White Room. Harness is files, not a runtime.

**Docs site:** Astro + Starlight in `packages/web`. Node 22.23.4+ for that package. Not the White Room dashboard (still no `app/` framework).

**CLI UI:** `@clack/prompts` for the TTY installer. Tests inject a wizard port; they must not load Clack.

**White Room runtime:** Copied static tree. Serve with `node .crucible/serve.mjs` (Node 20, no extra install, loopback). Chrome product label stays `Crucible`. Do not add an `app/` package or a frontend framework for the dashboard.
