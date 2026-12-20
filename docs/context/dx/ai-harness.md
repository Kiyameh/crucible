**Two trees:** `.cursor/` is this checkout’s installed harness (for developing Crucible). `template/` is what the CLI copies into other projects. A skill change that should ship must land in `template/`. Harness Studio ships as `template/.crucible/` and lands at `<target>/.crucible/` only when the installer opts in.

**Lockfile:** `crucible-lock.json` lists installed skills. It is a ticket of the install, not the catalog source of truth.

**Always-on:** Categories `config`, `tools`, `documentation`, and `core` install without asking, plus `.cursor/rules/` and `docs/` (existing rule/doc files are not overwritten; skills are replaced).
