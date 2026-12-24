Status: draft

## Problem Statement

The Skills map groups by a string computed from disk: frontmatter `category`, else the parent folder, else `uncategorized`. That identity dies on a flatten or rename, fights the sidecar UUID, and cannot be edited without moving files. White Room has not shipped, so there is no category history to seed.

This spec requires `white-room-memory-tags` (skill records already have `scores` and `tagIds`). Category chrome (create/assign UI) is a later spec.

## Solution

White Room keeps a **category catalog** sidecar `.crucible/memory/categories.json`. Each category has a UUID, overlay `projectId`, and a trimmed label unique per project (case-insensitive). Skill records gain `categoryId` (`null` = uncategorized). Catalog CRUD is `GET`/`PATCH /api/memory/categories`. Assignment is `setCategory` / `clearCategory` on `PATCH /api/memory/skills`. Delete of a category sets `categoryId` to `null` on skills of that `projectId`.

`readInventory` stops reading or exposing `category`. The map joins catalog labels onto skills. There is no editor in this spec. No seed from folders or frontmatter.

## User Stories

1. As a project owner, I want a category catalog under `.crucible/memory/`, so that map grouping survives dashboard reinstall.
2. As a project owner, I want each category to have a UUID not derived from the label, so that a rename does not mint a new column.
3. As a project owner, I want categories scoped to the active overlay project, so that host and user columns do not mix.
4. As a project owner, I want to create a category with a label via the API, so that a later UI has a catalog to edit.
5. As a project owner, I want to rename a category by id, so that assigned skills keep the same UUID and the column label updates.
6. As a project owner, I want to delete a category, so that a retired column leaves the catalog.
7. As a project owner, I want delete to set those skills’ `categoryId` to `null`, so that they become uncategorized instead of dangling.
8. As a project owner, I want duplicate labels in the same project rejected (trim, case-insensitive), so that `Config` and `config` are one category.
9. As a project owner, I want an empty or whitespace-only label rejected, so that the catalog cannot store blank column names.
10. As a project owner, I want to set a skill’s category to one catalog id, so that a skill belongs to at most one column.
11. As a project owner, I want to clear a skill’s category, so that it can return to uncategorized without deleting the catalog row.
12. As a project owner, I want set to the same id (and clear when already `null`) to succeed without a write, so that retries are safe.
13. As a project owner, I want set of an unknown or other-project category id refused, so that I cannot put a host column on a user skill.
14. As a project owner, I want set/clear on an orphan skill refused, so that a deleted file cannot change `categoryId`.
15. As a project owner, I want new skills to mint `categoryId: null`, so that they start uncategorized.
16. As a project owner, I want locator match and unique-hash rebind to keep `categoryId`, so that a move does not drop the column.
17. As a project owner, I do not want folder names or frontmatter `category` to group the map, so that disk layout is not taxonomy.
18. As a project owner, I do not want a one-shot import from the old derivation, so that the killed mechanism cannot sneak back.
19. As a project owner, I want GET of the catalog to list only the active `projectId`, sorted by label, so that the client does not filter.
20. As a project owner, I want GET of categories not to mint skill records, so that opening the catalog is not a skill sync.
21. As a project owner, I want static `/memory/categories.json` forbidden, so that the adapter is the only reader.
22. As a project owner, I want first install to write an empty categories envelope, so that git and preserve have a known file.
23. As a project owner, I want reinstall to restore `categories.json` with the rest of `memory/`, so that the catalog survives tree replace.
24. As a project owner, I do not want a category editor in this spec, so that chrome waits for the forthcoming design.
25. As a project owner, I still want the map to show columns from assigned labels, so that GET memory is enough to render grouping.
26. As a project owner, I want skills with `null` or unknown `categoryId` in one `uncategorized` column last, so that unassigned skills stay visible.
27. As a project owner, I want the sidebar filter, search (including category label), and sheet category line to use the joined label, so that the map does not read inventory `category`.
28. As a project owner, I want column icons still chosen from the label slug, so that UUID columns do not all look like `layers-linked` until the UI spec.
29. As a project owner, I do not want categories on rules or docs, so that only skills carry `categoryId`.
30. As a developer, I want inventory tests to stop asserting parent-folder/frontmatter category, so that discovery stays a path walk.
31. As a developer, I want fail closed on invalid categories JSON, so that a merge conflict cannot poison the next write.
32. As a developer, I want `authorId` `"local"` and ISO-8601 UTC timestamps on category writes, so that categories match other memory envelopes.
33. As a developer, I want serve tests for create/rename/delete, uniqueness, isolation, set/clear, and cascade-to-null, so that the matrix is asserted without a browser.
34. As a project owner, I want other `projectId` category records left on disk when I GET/PATCH as another source, so that switching source does not rewrite the other catalog.
35. As a project owner, I want a source switch to refetch inventory, skill memory, and the category catalog together, so that join matches the active project.
36. As a project owner, I want memory/category load failure visible without hiding the map, so that skills still render as uncategorized when the catalog GET fails.

## Implementation Decisions

- Public seams: categories envelope + repository kind `categories`; skill `categoryId`; `GET`/`PATCH /api/memory/categories`; skill PATCH `setCategory` / `clearCategory`; `readInventory` skill objects omit `category`; Skills map join. No category editor chrome.
- Disk: `.crucible/memory/categories.json`. Static deny `memory/` already covers it. `/api/file` does not grow a categories exception.
- Envelope `version: 1`, map keyed by category UUID:

```ts
type CategoryEnvelope = {
  version: 1
  records: Record<string, CategoryRecord>
}

type CategoryRecord = {
  id: string // UUID, same as the map key
  projectId: string
  label: string // trimmed, non-empty
  authorId: string
  createdAt: string
  updatedAt: string
}

// Skill records (in addition to scores and tagIds)
categoryId: string | null
```

- UUID: `crypto.randomUUID()`. Label uniqueness: same `projectId`, trim, case-insensitive lowercased compare. Uniqueness does not span projects. `uncategorized` is **not** a catalog row; it is the absence of a resolvable `categoryId`.
- Install: empty categories envelope if missing. Preserve of whole `memory/` restores the file when present.
- Skill mint writes `categoryId: null`. Locator match does not touch it. Rebind keeps it. Rules records must not include `categoryId`.
- `GET /api/memory/categories`: load categories envelope only (no skill/rule sync). 200 `{ records: CategoryDto[] }` for the active `projectId`, sorted by `label`. DTO is the record fields. Invalid envelope → 500, no write.
- `PATCH /api/memory/categories` with `op`:
  - `createCategory` `{ "op": "createCategory", "label": string }` — trim; empty → 400; duplicate in project → 409; mint UUID; `authorId` `"local"`; timestamps now; persist; return that category.
  - `updateCategory` `{ "op": "updateCategory", "id": string, "label": string }` — missing/wrong project → 404; trim/empty → 400; duplicate vs another row → 409; set `label`, `updatedAt`, `authorId`.
  - `deleteCategory` `{ "op": "deleteCategory", "id": string }` — missing/wrong project → 404; drop the row; set `categoryId` to `null` on skill records of that `projectId` whose `categoryId` equals `id`; persist both envelopes if skills changed.
- Unknown op / invalid JSON / missing fields → 400. Other methods → 405 `Allow: GET, PATCH`.
- Skill PATCH:
  - `{ "id", "op": "setCategory", "categoryId": string }` — skill missing/wrong project → 404; orphan → 409; category missing or other `projectId` → 404; if already that id, 200 no write; else set, `updatedAt`, `authorId`, persist.
  - `{ "id", "op": "clearCategory" }` — skill missing/wrong project → 404; orphan → 409; if already `null`, 200 no write; else `categoryId: null`, persist.
- Score, acknowledge, and tag ops unchanged. Category ops on `/api/memory/rules` → 400.
- Inventory: do not parse frontmatter `category` for grouping; do not use parent path segments as category; omit `category` on skill objects. Frontmatter `name`, `description`, `version`, `updated`, `dependencies` unchanged.
- Map: fetch `/api/memory/categories` with skill memory. Join `categoryId` → catalog `label`. Missing catalog row or `null` → display id/label `uncategorized`. Columns = distinct resolved ids among visible skills; `uncategorized` last. Filter, sidebar counts, search haystack (name, description, joined label), sheet category text use that label. `iconForCategory` still keys off the label (existing slug map). No create/rename/delete/assign controls.
- Catalog GET in flight or failed: map still renders; treat all as uncategorized; show the existing memory-error chrome (or the same pattern). Source switch refetches inventory, skills memory, and categories.
- Repository kind `categories` beside `tags` / `skills` / `rules`. Zod fail closed. Cancelled wizard still must not create `.crucible/` when absent.

This spec **supersedes** agnostic-discovery grouping from disk (stories that take category from metadata or parent folder). Observed columns remain, but the observed values are memory labels.

## Testing Decisions

- Envelope/install: first install writes empty `categories.json`; reinstall keeps records; skill mint `categoryId: null`; rebind keeps `categoryId`; invalid JSON throws, bytes unchanged. Prior art: `install-white-room.test.ts`, `sync-artifact-memory.test.ts`.
- Inventory: depth-1/2/3 fixtures no longer assert folder or frontmatter as `category`; skill objects have no `category` key. Prior art: `read-inventory.test.ts`.
- Serve: create/list/update/delete; duplicate 409; empty 400; GET filters `projectId`; delete nulls only that project’s skill `categoryId`; set/clear idempotent; unknown id 404; orphan 409; `GET /memory/categories.json` 403; GET categories does not mint skills. Prior art: `serve.test.ts`.
- Map model: fixtures pass joined category labels (not inventory `category`); `uncategorized` last; search matches label; icons from label. Page fetches categories. Prior art: `skills-map-model.test.ts`.
- No browser tests for an editor.

## Out of Scope

- Category editor, color, custom icon field, drag-and-drop columns.
- Seeding from folders or frontmatter. Writing `category` back into `SKILL.md`.
- Rules/docs categories. Tags vs categories merge.
- Changing discovery depth or overlay roots.

## Further Notes

- Land after `white-room-memory-tags` so skill records already have `scores` and `tagIds`.
- Trade-off: until the UI spec, a fresh install shows one `uncategorized` column unless something calls the categories API. Accepted: no prod data, no seed.
- Dangling `categoryId` (corrupt file, partial write) renders as `uncategorized` in the map; it does not mint a column from the UUID.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: `categories.json`; `categoryId` nullable; no disk derivation; no seed; inventory omits `category`; map join without editor; HTTP clone of tags with set/clear; delete → null; icons by label.
