Status: draft

## Problem Statement

White Room already lets a project owner point at Cursor, Claude, or Other roots. The dashboard still *interprets* those trees as this repo’s harness: lifecycle phases, a `stack` technology band, four canonical rule filenames, and a docs store of glossary / specs / context / adr. A foreign Agent Skills tree is empty, mis-grouped, or missing files that do not match those names. The lockfile is a second, Crucible-only contract: a missing or invalid `crucible-lock.json` should not decide whether the dashboard can open.

## Solution

White Room stays a Crucible product (brand, chrome, overlay presets, three panels, ratings, dependency edges). Discovery becomes **observed disk**, not harness taxonomy.

Skills: any `SKILL.md` one to three directories under the configured skills root. Category comes from skill metadata first, then from the parent directory of the skill folder; a skill sitting directly under the skills root is `uncategorized`. The map draws one column per observed category.

Rules: any `.md` or `.mdc` under the rules root, at any depth, plus project-root index files (`CLAUDE.md`, `AGENTS.md`, and the overlay `indexFile` when set). No privileged filenames.

Docs: any `.md` under the docs root. The sidebar is the first path segment that actually contains markdown. The main pane is a selectable tree. Preview and expand stay.

The dashboard never reads the harness lockfile.

## User Stories

1. As a project owner, I want installed skills discovered from `SKILL.md` files under my configured skills root, so that the map matches disk rather than a Crucible catalog.
2. As a project owner, I want skills at one, two, or three directory levels under that root included, so that both flat Claude trees and nested Cursor trees appear.
3. As a project owner, I want a `SKILL.md` deeper than three levels ignored, so that stray copies inside skill packages do not become map nodes.
4. As a project owner, I want a `SKILL.md` sitting in the skills root itself ignored, so that a skill is always a folder with a file inside.
5. As a project owner, I want category taken from the skill’s `category` metadata when present, so that a flat tree can still group.
6. As a project owner, I want category taken from the immediate parent of the skill folder when metadata has no category, so that `…/react/my-skill/SKILL.md` groups as `react`.
7. As a project owner, I want a depth-one skill without metadata category grouped as `uncategorized`, so that the skill folder name is not treated as a category.
8. As a project owner, I want metadata category to win over the directory name, so that I can recategorize without moving files.
9. As a project owner, I want each distinct category to become a map column, so that grouping is not limited to Crucible lifecycle names.
10. As a project owner, I want no empty canonical columns, so that a repo with two categories does not show six blank phase rails.
11. As a project owner, I want `uncategorized` last when it has any skills, so that unnamed skills do not lead the grid.
12. As a project owner, I want category identity case-insensitive after trim, so that `Config` and `config` share a column.
13. As a project owner, I want the column label to keep the original spelling of the first skill that defined that id, so that display is not forcibly lowercased.
14. As a project owner, I want the skills sidebar to list observed categories with counts, so that I can filter what exists.
15. As a project owner, I want a category filter to hide other columns, so that a large grid becomes one column.
16. As a project owner, I want clicking the active category (or View all) to clear the filter, so that I can return to the full map.
17. As a project owner, I want search, dependency edges, the skill sheet, and local ratings to keep working, so that agnostic grouping does not remove the rest of the map.
18. As a project owner, I do not want a `stack` band or a `technology` field, so that third-level folders are ordinary categories.
19. As a project owner, I do not want nested versus flat layout modes to change discovery, so that one walk covers every profile.
20. As a project owner, I want rules listed from every `.md` and `.mdc` under my rules root, including nested folders, so that I am not limited to a flat Cursor rules directory.
21. As a project owner, I want `CLAUDE.md` and `AGENTS.md` at the project root included when they exist, so that Claude and Agents indexes are visible without living under `rules/`.
22. As a project owner, I want the overlay `indexFile` included when it exists, so that a configured index name is not dropped if it is not one of those two.
23. As a project owner, I want duplicate index paths inventoried once, so that `indexFile: CLAUDE.md` plus auto-detect does not show two cards.
24. As a project owner, I want each rule identified by its posix path relative to the project, so that nested files with the same basename do not collide.
25. As a project owner, I want the filename as the visible label, so that cards stay readable.
26. As a project owner, I want index files in the same list as folder rules, so that I do not learn a second Rules IA.
27. As a project owner, I want invocation scope only from `alwaysApply` and `globs` in frontmatter, so that YAML-less Claude rules are unscoped rather than fake always-on.
28. As a project owner, I do not want four Crucible filenames sorted or labeled as “base”, so that a foreign ruleset is not ranked under our harness.
29. As a project owner, I want search, auto-only filter, inspector body, and heading chips to keep working on the new list, so that Rules remains an inspector.
30. As a project owner, I want every `.md` under my docs root inventoried, at any depth, so that a non-Crucible docs tree is still browsable.
31. As a project owner, I want non-markdown files omitted from Docs, so that SVGs are not treated as documents.
32. As a project owner, I want first-level files and folders that contain at least one markdown descendant in the Docs sidebar, so that navigation matches the docs folder.
33. As a project owner, I want a first-level folder with no markdown descendants omitted from the sidebar, so that empty trees do not appear.
34. As a project owner, I want choosing a sidebar folder to show that subtree as a tree of selectable markdowns, so that I can pick a file without Crucible section types.
35. As a project owner, I want choosing a first-level markdown in the sidebar to select that file for preview, so that root READMEs are reachable.
36. As a project owner, I want View all to show the full docs tree, so that I can clear the folder filter.
37. As a project owner, I want a document title from the first ATX heading, or the basename if none, so that the tree is labeled from the file.
38. As a project owner, I want selecting a tree node to preview that markdown, so that the current preview pane still works.
39. As a project owner, I want Expand to open the same markdown in a modal, so that long files stay readable.
40. As a project owner, I want Docs search on path and title, so that I can find a file without knowing the folder.
41. As a project owner, I want Docs stats to count markdown files only, so that a glossary term counter is not implied.
42. As a project owner, I do not want glossary term parsing, spec `Status:` extraction, or specs/context/adr buckets, so that Docs does not require the knowledge-store layout.
43. As a project owner, I want files and directories whose names start with `.` ignored in skills, rules, and docs walks, so that hidden trees are not inventoried.
44. As a project owner, I want `/api/file` to allow the three configured roots and the project-root index files, so that preview can load those paths and still refuse `.env`.
45. As a project owner, I want a missing skills, rules, or docs root to yield empty collections, so that a partial project still opens.
46. As a project owner, I want White Room never to read `crucible-lock.json`, so that pins, failed fetches, and `agentTarget` cannot block or color the dashboard.
47. As a project owner, I want install and Settings to ignore the lockfile, so that a profile mismatch does not abort copy or save.
48. As a project owner, I still want `--agent` and Settings profile presets to fill default roots, so that Cursor / Claude / Other remain convenient starting points.
49. As a project owner, I want new config writes to omit `skillsLayout`, so that a dead field is not reintroduced.
50. As a project owner with an old config that still has `skillsLayout`, I want that file to load and the field ignored, so that a reinstall is not required.
51. As a project owner, I want the Settings control for skills layout removed, so that I cannot think nested/flat still changes discovery.
52. As a project owner, I want chrome, product name, ratings, and the three panel routes unchanged in identity, so that this is still Crucible White Room.
53. As a developer, I want inventory tests on temp fixtures that are not this harness’s folder names, so that regressions cannot hide behind Crucible taxonomy.
54. As a developer, I want the map, rules, and docs view-models tested against the new inventory shapes, so that UI grouping is not hardcoded in page scripts.

## Implementation Decisions

- Public seams remain: `readInventory` (pure disk read), `GET /api/inventory`, `GET /api/file`, the three view-model modules, and Settings/install writers of the overlay config. White Room still does not write the harness lockfile.
- `readInventory` does not open `crucible-lock.json`. Skills have no origin, pin, or dest. There is no `failed` array on the inventory object. An invalid or missing lockfile is irrelevant.
- Install profile resolve no longer preselects from the lockfile and no longer aborts on `agentTarget` mismatch. Settings save no longer rejects a profile because of the lockfile. `--agent`, existing config, and Clack remain the profile sources.
- Overlay roots and `indexFile` stay. `skillsLayout` is optional on parse; present values are ignored by discovery. New config writes omit it. Changing `profile` still reapplies that profile’s default roots and `indexFile`.
- Discovery skips any file or directory whose **name** (one path segment) starts with `.`.
- Skills: walk the skills root for files named `SKILL.md`. Depth is the number of directories from the skills root down to and including the skill folder. Depth 0 (file in the root) and depth greater than 3 are skipped. Frontmatter `name`, `description`, `version`, `updated`, `dependencies`, and `category` stay as today (including indented `metadata` keys already flattened by the field parser).
- Skill `category` (display): non-empty frontmatter `category` after trim, else if depth is 1 then `uncategorized`, else the immediate parent segment of the skill folder. Skill grouping id is that string trimmed and lowercased. The map column label is the first original display string seen for that id.
- Inventory skill objects expose `category` (display string) and no `phase` or `technology`.
- Map view-model: one band of columns, one per observed category id among **visible** skills after search, except `uncategorized` is last when present. Search still matches name, description, and category. Filter by category id hides other columns. Active filter toggles off when clicked again. Edges, votes, sheet, and Top rated are unchanged except they read `category` instead of phase/technology.
- Rules: recursive `.md` and `.mdc` under the rules root, plus each of: overlay `indexFile` if set, `CLAUDE.md`, `AGENTS.md`, resolved against the project disk root, existing files only, posix paths, unique by path. Index files are not scanned inside skill packages. Sort by path. Scope classification unchanged (`always` / `glob` / `unscoped` from frontmatter). Body, headings, globs, `alwaysApply` stay on the rule object. View-model drops `kind` and `baseCount` and any privileged filename list; cards follow path order. Filename remains the card title; path is the identity and inspector subtitle.
- Docs inventory is a flat array of `{ path, updated? }` for `.md` files under the docs root (git `updated` same rule as today). No glossary object, specs array, context array, adr array, issues nesting, or `status`.
- Docs view-model: sidebar entries are unique first path segments under the docs root that have at least one inventoried file (a first-level `.md` is its own entry). Folder filter restricts the tree to that segment; a first-level file filter selects that path. Tree nodes are directories and markdown files derived from the filtered paths. Title is first ATX heading of the loaded body when previewing; listing title may use basename until the body is loaded, or the first heading if the view-model is given bodies—listing uses basename always, preview header uses heading-or-basename once the file is fetched. Stats: `docCount` = inventoried markdown files; no `termCount`. Search: path and title (basename and heading when known). Preview and Expand keep the current markdown rendering and modal.
- `GET /api/file` allows posix prefixes of the active `skillsRoot`, `rulesRoot`, and `docsRoot`, plus exact project-relative index paths that the inventory would include (`CLAUDE.md`, `AGENTS.md`, overlay `indexFile`). Escape, 403, 404, and symlink rules stay.
- Chrome copy that names glossary, specs, context, ADRs, phases, or canonical rule files is replaced with generic Skills / Rules / Docs language. Product name remains Crucible.

Inventory shape (decision, not a live prototype dump):

```ts
type HarnessInventory = {
  skills: InventorySkill[]
  rules: InventoryRule[]
  docs: InventoryDoc[]
}

type InventorySkill = {
  name: string
  description: string
  category: string
  dependencies: string[]
  path: string
  version?: string
  updated?: string
}

type InventoryRule = {
  path: string
  filename: string
  alwaysApply: boolean
  globs: string[]
  headings: string[]
  body: string
  scope: "always" | "glob" | "unscoped"
}

type InventoryDoc = {
  path: string
  updated?: string
}
```

## Testing Decisions

- Tests assert observable inventory objects and view-model outputs on temp fixtures. They do not use this repo’s phase names, four rule filenames, or `docs/specs/<feature>/spec.md` as the only happy path.
- Skills fixtures: depth 1 without category → `uncategorized`; depth 2 parent folder; depth 3 immediate parent (not the first segment); frontmatter category overrides folder; depth 4 omitted; `SKILL.md` in the skills root omitted; `.hidden` skipped; `Config` and `config` share a column id.
- Rules fixtures: nested `.mdc`; YAML-less `.md` unscoped; root `CLAUDE.md` present; duplicate `indexFile` + `CLAUDE.md` once; two files named `notes.md` in different folders distinguished by path.
- Docs fixtures: nested markdown; `logo.svg` omitted; empty first-level folder omitted; first-level `README.md` in the sidebar; `_inbox` with markdown included (not a dotfile).
- Lockfile: inventory succeeds with no lockfile, with an invalid lockfile, and with `agentTarget` disagreeing with the overlay profile. Install and Settings save succeed in the disagreeing case.
- Config: parse accepts missing `skillsLayout`; new writes omit it; an old file with `nested` still loads.
- File API: index path allowed; path outside roots and indexes forbidden.
- Map: only observed columns; filter hides others; uncategorized last; no `phase`/`technology` in the model input.
- Rules view-model: no `kind: base`; order is path.
- Docs view-model: sidebar from first segments; tree from paths; no term parse.
- Prior art: White Room `read-inventory.test.ts`, `skills-map-model.test.ts`, `rules-viewer-model.test.ts`, `docs-viewer-model.test.ts`, `serve.test.ts`, `install-white-room.test.ts`, `config.test.ts`.

## Out of Scope

- Canonical category icons (a later overlay of known names onto icons).
- Writing, migrating, or displaying harness lockfile origin/pin/failed.
- Changing Crucible CLI install dests, catalog taxonomy, or harness git layout.
- Mixing several skills roots in one inventory.
- `.mdx` or non-markdown docs; rule files other than `.md` / `.mdc`.
- Parsing `<!-- crucible-rules -->` instead of the whole index file.
- Renaming the chrome product away from Crucible.
- A fourth agent profile.
- Multi-repo behavior beyond the existing projects overlay.

## Further Notes

- Seam: overlay supplies roots; `readInventory` supplies three untyped-by-harness collections; each panel’s view-model is the only place UI structure is derived.
- This spec **supersedes** White Room clauses in `harness-inventory` (Cursor-only paths, phase/technology, lockfile join, docs store shape), `white-room-agent-layouts` (nested/flat discovery, lockfile abort/hint, docs still glossary/specs/context/adr), `crucible-studio-skills-map` (fixed bands and empty canonical columns), `crucible-studio-rules-viewer` (canonical base filenames), and `crucible-studio-docs-viewer` (glossary/specs/context/adr and term counts). Overlay presets, Settings, multi-repo projects, and chrome identity in those specs still apply.
- Trade-off: dropping lockfile join hides pin/origin in the dashboard. That is intended; White Room is a disk inspector, not a CLI install report.
- Trade-off: depth cap 3 will omit deeply nested `SKILL.md` files. Owner can flatten or set `category` metadata and stay within three levels.
- Assumption: listing titles in the docs tree use basename until preview loads; the preview header then uses heading-or-basename. Search matches path and basename always, and heading once that file has been loaded in the session if the client caches it—server search is inventory path only unless the client already has bodies. Keep server-side docs search on path (and basename derived from path) so inventory stays body-free.
- Assumption: “first original display string” for a category label is the first skill in path-sort order with that id.

## Comments

- 2026-12-23: Conceptualize closed. Agnostic to harness taxonomy and lockfile; not to brand, overlay, or the three panels. Skills 1–3 / metadata then parent / dynamic columns. Rules recursive + indexes. Docs flat markdown + first-level nav + tree. `skillsLayout` ignored.
