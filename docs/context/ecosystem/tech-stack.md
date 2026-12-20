**Runtime:** Node 20+ and git. ESM TypeScript (`strict`).

**CLI UI:** `@clack/prompts` for the TTY installer. Tests inject a wizard port; they must not load Clack.

**Harness Studio:** The CLI can copy `template/.crucible/` into a consumer project (`<target>/.crucible/`) when the person opts in. There is no HTTP server or dashboard UI yet. Do not add an `app/` package.
