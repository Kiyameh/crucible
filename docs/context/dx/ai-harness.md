**Two trees:** `.cursor/` is this checkout’s installed harness (for developing Crucible). `packages/harness` is what the Client fetches into other projects. A skill change that should ship must land in `packages/harness`. White Room ships `packages/white-room/tree` and lands at `<target>/.crucible/` only when that CLI runs.

**Lockfile:** `crucible-lock.json` lists installed skills. It is a ticket of the Client install, not the catalog source of truth. White Room does not write a lockfile.

**Always-on:** Categories `config`, `tools`, `documentation`, and `core` install without asking, plus `.cursor/rules/` and `docs/` (existing rule/doc files are not overwritten; skills are replaced).
