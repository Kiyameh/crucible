**Ship vs develop:** `.cursor/` is this checkout’s installed harness. `packages/harness` is what Crucible CLI fetches into other projects. A skill change that should ship must land in `packages/harness`.

**Site vs harness docs:** Public documentation is `packages/web/src/content/docs/`, not installed `docs/context/` and not `docs/site/`. After a public CLI, Harness, or White Room contract change, follow `.cursor/skills/documentation/sync-web-docs/SKILL.md`.

**Dashboard:** White Room ships `packages/white-room/tree` into `<target>/.crucible/` only when that CLI runs. Crucible CLI never creates, replaces, or deletes `.crucible/`.

**Lockfile:** `crucible-lock.json` is the Crucible CLI inventory (`installerVersion`, `sourceRevision`, installed skills/rules/docs with `kind`, `pin`, `contentHash`). White Room does not write one.

**Install:** No always-on skill categories. Routers `project-context` and `style-context` always install. `clean-code` and `clean-workflow` are optional. Unselected `docs/context` files are absent. Existing skills/rules preview before overwrite; non-empty context docs are never overwritten. Third-party catalog stubs stay in CLI code; there is no `harness.json`.
