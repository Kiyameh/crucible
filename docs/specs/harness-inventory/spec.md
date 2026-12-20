Status: draft

## Problem Statement

Harness Studio will show the skills, rules, and docs that are actually installed in a project. The installer catalog is an offer list, not that picture. Without a disk inventory, a later local server would have to guess, reuse mock JSON, or invent fields the tree does not have.

## Solution

A pure reader walks a project root and returns one inventory: skills from `.cursor/skills` (including `stack/`), rules from `.cursor/rules`, docs from the real `docs/` layout, plus lockfile origin/pin/dest and `failed` when `crucible-lock.json` exists. Missing trees are empty. Status and owner are never fabricated.

## User Stories

1. As a Studio server, I want one function that takes a project path and returns the inventory, so that phase 03 can serialize it without scanning disk itself.
2. As a Studio server, I want skills discovered from `.cursor/skills/**/SKILL.md`, so that the map matches what is installed, not the offer catalog.
3. As a Studio server, I want each skill’s name and description from its frontmatter, so that labels match the files on disk.
4. As a Studio server, I want version and updated when the skill file records them, so that I can show dates the file actually has.
5. As a Studio server, I want skill dependencies from frontmatter, so that the map can draw edges that exist.
6. As a Studio server, I want phase from the first path segment under `.cursor/skills`, so that grouping matches the harness layout.
7. As a Studio server, I want technology from the second path segment when phase is `stack`, so that stack skills group by technology.
8. As a Studio server, I want `stack/` skills included, so that the map is not core-only.
9. As a Studio server, I want origin, pin, and dest from the lockfile when that file exists and lists the skill, so that third-party pins are visible.
10. As a Studio server, I want those lockfile fields omitted when there is no lockfile or the skill is not in it, so that I do not invent origin.
11. As a Studio server, I want `failed` from the lockfile when present, so that fetch errors still show.
12. As a Studio server, I want `failed` to be empty when the lockfile is missing, so that a hand-copied harness still inventories.
13. As a Studio server, I want an invalid lockfile to fail the read, so that I do not silently drop pins.
14. As a Studio server, I want rules from `.cursor/rules` markdown/mdc files, so that the rules viewer has real files.
15. As a Studio server, I want each rule’s filename, alwaysApply, globs, markdown headings, and full body, so that the viewer can list and preview without a second read.
16. As a Studio server, I want alwaysApply vs glob vs neither distinguished from the file, so that I do not invent a “manual” label beyond what those fields imply.
17. As a Studio server, I want `docs/GLOSSARY.md` when it exists, so that the glossary is not a fake SPEC file.
18. As a Studio server, I want each `docs/specs/<feature>/` that has `spec.md`, so that specs follow the real store, not `SPEC-01-*.md`.
19. As a Studio server, I want spec status only if the spec file states it, so that I do not invent workflow fields.
20. As a Studio server, I want files under `docs/context/`, so that the context tree is the installed one.
21. As a Studio server, I want `docs/adr/` entries, so that ADRs use `adr/` not `adrs/`.
22. As a Studio server, I want doc updated times only from git or file metadata when available, so that I do not invent owner or dates.
23. As a Studio server, I want missing skills, rules, or docs directories to yield empty lists, so that a partial project still returns an inventory.
24. As a developer, I want tests on temp project fixtures, so that catalog generation is not the source of truth for the map.
25. As a developer of the installer, I want this phase not to serve HTTP or call the reader from the CLI, so that install behavior stays unchanged.

## Implementation Decisions

- Public seam: `readInventory(projectRoot)` returns a structured inventory. It does not write files, open a port, or import the offer catalog.
- Skills: walk `.cursor/skills` for `SKILL.md`. Name, description, version, updated, and dependencies come from YAML-like frontmatter (`name` / `description` / `metadata.version` / `metadata.updated` / `metadata.dependencies` or the same keys at the top level). Missing optional fields are omitted, not defaulted to mock values.
- Phase is the first directory under `.cursor/skills`. Technology is the second directory only when phase is `stack`; otherwise technology is omitted/null.
- Lockfile path is `crucible-lock.json` at the project root. If absent, skills have no origin/pin/dest and `failed` is `[]`. If present, parse it; join `installed` onto skills by name; expose `failed` as recorded. Invalid JSON or a document missing `installed`/`failed` arrays throws.
- Rules: files in `.cursor/rules` with `.mdc` or `.md`. `alwaysApply` and `globs` come from frontmatter. Headings are ATX headings in the body. Body is the full file text. A rule with `alwaysApply: true` is always-on; else if globs are set it is glob-scoped; else it is unscoped (no extra mock label required beyond those three states).
- Docs: `docs/GLOSSARY.md` if present. Specs: each subdirectory of `docs/specs` that contains `spec.md` (skip `_inbox` unless it is a real feature with `spec.md`). Context: files under `docs/context` (any depth). ADRs: `docs/adr/*.md`. No `SPEC-01-*` and no `docs/adrs/`.
- Optional `updated` on docs/skills: `git log -1 --format=%cI` for that path inside the project, or frontmatter `updated` when git has nothing. If both missing, omit. Never add owner.
- Spec entries may include `status` only when `spec.md` has a `Status:` line.
- Empty or missing `.cursor/skills`, `.cursor/rules`, or `docs` is success with empty collections.
- The reader lives in the CLI package next to other Node scans so existing `npm --prefix cli test` covers it. The CLI installer does not call it. Phase 03 consumes the returned model (and may relocate the module into `.crucible/` with the server).
- Do not mutate the harness. Do not add inventory JSON into the copied Studio stub in this phase.

Shape (contract for the server):

```ts
type HarnessInventory = {
  skills: InventorySkill[]
  rules: InventoryRule[]
  docs: InventoryDocs
  failed: InventoryFailedFetch[]
}
```

## Testing Decisions

- One public seam: `readInventory`. Tests build a temp project tree and assert the returned object. They do not call `generateCatalog` as the expected value.
- Fixtures: skills with and without deps; a stack skill with a technology segment; lockfile absent / present / failed entries / skill listed vs not listed; invalid lockfile throws; rules alwaysApply, globs, and neither; GLOSSARY present/absent; a feature spec with Status; context files; an ADR; git `updated` only when the fixture can supply it (omit assertions that require a real repo if the temp dir is not a git work tree).
- Prior art: `install-harness.test.ts` temp directories and `node:assert/strict`.

## Out of Scope

- HTTP, static file serving, and any UI.
- Calling the reader from the install CLI.
- Mutating skills, rules, or docs.
- Using the offer catalog as the map source.
- Invented owner, mock spec filenames, or `docs/adrs/`.
- Ratings, votes, or localStorage.

## Further Notes

- Seam: `readInventory(projectRoot)`. Catalog scan code is similar but answers a different question (template offer vs installed tree); do not reuse it as the expected fixture.
- Trade-off: git dates need `git` available, which the installer already requires. Temp tests that are not git repos simply omit `updated`.
- Phase 03 serializes this object; keep it JSON-safe (plain data, no class instances).
