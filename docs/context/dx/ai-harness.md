**Ship vs develop:** `.cursor/` is this checkout’s installed harness. `packages/harness` is what Crucible CLI fetches into other projects. A skill change that should ship must land in `packages/harness`.

**Dashboard:** White Room ships `packages/white-room/tree` into `<target>/.crucible/` only when that CLI runs. Crucible CLI never creates, replaces, or deletes `.crucible/`.

**Lockfile:** `crucible-lock.json` is a Crucible CLI skill ticket (`installerVersion`, `sourceRevision`, installed skills). White Room does not write one.

**Always-on:** Categories `config`, `tools`, `documentation`, and `core` install without asking, plus `.cursor/rules/` and `docs/` (existing rule/doc files are not overwritten; skills are replaced). Always-on lists and third-party catalog stubs stay in CLI code; there is no `harness.json`.
