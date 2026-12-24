Status: draft

## Problem Statement

The Skills map draws relation arrows from skill **names** in `SKILL.md` frontmatter (`dependencies`). That identity dies on a rename, collides when two skills share a name, and cannot be edited without writing harness files. Artifact memory already gives each skill a UUID; the graph still ignores it. White Room has not shipped a dependency editor, and this spec does not seed from YAML, so a fresh install has an empty graph until something writes the API.

This spec requires `white-room-memory-categories` (skill records already have `scores`, `tagIds`, and `categoryId`). Linking chrome is a later spec.

## Solution

White Room keeps a **dependency edge** sidecar `.crucible/memory/dependencies.json`. Each record is a directed edge: UUID, overlay `projectId`, `fromId` (the skill that depends), `toId` (the skill it depends on). There is no `dependsOnIds` field on skill records. CRUD is `GET`/`PATCH /api/memory/dependencies` only (`createDependency` / `deleteDependency`). Skill PATCH does not grow dependency ops.

`readInventory` stops exposing `dependencies`. The map joins edge ids onto live skill paths and names. There is no editor in this spec. No seed from frontmatter. CLI install graphs stay on YAML.

## User Stories

1. As a project owner, I want dependency edges under `.crucible/memory/`, so that the graph survives dashboard reinstall.
2. As a project owner, I want each edge to have a UUID not derived from skill names, so that a rename does not mint a new relation.
3. As a project owner, I want edges scoped to the active overlay project, so that host and user graphs do not mix.
4. As a project owner, I want `fromId` to mean the depender and `toId` the depended-on skill, so that sheet “Depends on” / “Used by” stay a reverse of one directed store.
5. As a project owner, I want to create an edge via the API, so that a later UI has a graph to edit.
6. As a project owner, I want to delete an edge by id, so that a retired link leaves the graph.
7. As a project owner, I want create of the same `(fromId, toId)` in that project to succeed without a second row, so that retries are safe.
8. As a project owner, I want a skill depending on itself refused, so that the graph cannot store a self-loop.
9. As a project owner, I want cycles among distinct skills allowed, so that the map can show mutual or looped use without CLI install policy.
10. As a project owner, I want create of an unknown or other-project skill id refused, so that I cannot point a host skill at a user skill.
11. As a project owner, I want create when either endpoint is an orphan refused, so that a deleted file cannot grow the graph.
12. As a project owner, I want GET of edges to list only the active `projectId`, sorted by `fromId` then `toId`, so that the client does not filter.
13. As a project owner, I want GET of dependencies not to mint skill records, so that opening the graph is not a skill sync.
14. As a project owner, I want PATCH create/delete to sync skill memory first, so that on-disk skills can receive ids before the edge is stored.
15. As a project owner, I want static `/memory/dependencies.json` forbidden, so that the adapter is the only reader.
16. As a project owner, I want first install to write an empty dependencies envelope, so that git and preserve have a known file.
17. As a project owner, I want reinstall to restore `dependencies.json` with the rest of `memory/`, so that the graph survives tree replace.
18. As a project owner, I do not want a dependency editor in this spec, so that chrome waits for the forthcoming design.
19. As a project owner, I do not want a one-shot import from frontmatter names, so that the killed name graph cannot sneak back.
20. As a project owner, I do not want `dependencies` on inventory skill objects, so that the map cannot keep reading YAML names.
21. As a project owner, I want arrows, related highlighting, and sheet Depends on / Used by to use joined memory edges, so that GET memory is enough to render the graph.
22. As a project owner, I want an edge skipped at join when `from` or `to` is missing from inventory or is orphan, so that a dangling row does not draw a ghost arrow.
23. As a project owner, I want those dangling rows left on disk, so that a file that returns can rebind without recreating the edge.
24. As a project owner, I do not want skill records to grow a dependency id list, so that the edge envelope is the single store.
25. As a project owner, I do not want dependencies on rules or docs, so that only skill ids appear as `fromId` / `toId`.
26. As a project owner, I want other `projectId` edge records left on disk when I GET/PATCH as another source, so that switching source does not rewrite the other graph.
27. As a project owner, I want a source switch to refetch inventory, skill memory, and the dependency envelope together, so that join matches the active project.
28. As a project owner, I want dependency GET failure visible without hiding the map, so that skills still render with no arrows when the graph GET fails.
29. As a developer, I want inventory tests to stop asserting frontmatter `dependencies` on skill objects, so that discovery stays a path walk plus name/description/version/updated.
30. As a developer, I want fail closed on invalid dependencies JSON, so that a merge conflict cannot poison the next write.
31. As a developer, I want `authorId` `"local"` and ISO-8601 UTC timestamps on edge writes, so that dependencies match other memory envelopes.
32. As a developer, I want serve tests for create/delete, idempotent duplicate, self-loop, isolation, orphan, and static deny, so that the matrix is asserted without a browser.
33. As a developer, I want map-model tests to take edge records (not inventory name lists), so that arrows are asserted at the join seam.
34. As a project owner, I want unknown methods on the dependencies route refused with GET/PATCH allowed, so that the contract matches other memory catalogs.
35. As a project owner, I want skill and rule PATCH contracts unchanged, so that scores, tags, categories, and acknowledge keep working.

## Implementation Decisions

- Public seams: dependencies envelope + repository kind `dependencies`; `GET`/`PATCH /api/memory/dependencies`; `readInventory` skill objects omit `dependencies`; Skills map join for arrows, related paths, and sheet relation rows. No dependency editor chrome. Skill records stay `scores` / `tagIds` / `categoryId` only.
- Disk: `.crucible/memory/dependencies.json`. Static deny `memory/` already covers it. `/api/file` does not grow a dependencies exception.
- Envelope `version: 1`, map keyed by edge UUID:

```ts
type DependencyEnvelope = {
  version: 1
  records: Record<string, DependencyRecord>
}

type DependencyRecord = {
  id: string // UUID, same as the map key
  projectId: string
  fromId: string // skill UUID, depender
  toId: string // skill UUID, depended-on
  authorId: string
  createdAt: string
  updatedAt: string
}
```

- UUID: `crypto.randomUUID()`. `fromId` and `toId` are skill UUIDs. Uniqueness: one row per `(projectId, fromId, toId)`. Uniqueness does not span projects. Direction is stored once; “Used by” is the reverse join.
- Install: empty dependencies envelope if missing. Preserve of whole `memory/` restores the file when present.
- Skill mint, locator match, and unique-hash rebind do not read or write the dependencies envelope. Rules records must not include edge fields.
- `GET /api/memory/dependencies`: load dependencies envelope only (no skill/rule sync). 200 `{ records: DependencyDto[] }` for the active `projectId`, sorted by `fromId` then `toId` (posix/localeCompare). DTO is the record fields. Invalid envelope → 500, no write.
- `PATCH /api/memory/dependencies` syncs skill memory for the active project, then applies `op`:
  - `createDependency` `{ "op": "createDependency", "fromId": string, "toId": string }` — missing/invalid ids → 400; `fromId === toId` → 400; either skill missing or other `projectId` → 404; either orphan → 409; if an edge with that pair already exists in the project, 200 return that record, no write; else mint UUID, `authorId` `"local"`, timestamps now, persist, return that edge.
  - `deleteDependency` `{ "op": "deleteDependency", "id": string }` — missing/wrong project → 404; drop the row; persist; 200 with `{ "id" }` or the deleted record.
- No `updateDependency`. Unknown op / invalid JSON / missing fields → 400. Other methods → 405 `Allow: GET, PATCH`.
- Skill PATCH and rule PATCH do not accept dependency ops. Existing score, tag, category, and acknowledge ops unchanged.
- Inventory: omit `dependencies` on skill objects. Do not use frontmatter `dependencies` for map or inventory. Frontmatter `name`, `description`, `version`, `updated` unchanged. Do not write `SKILL.md`.
- Map: fetch `/api/memory/dependencies` with skill memory (and existing category/tag fetches). Join: memory record id for each inventory path; keep an edge only when both endpoints resolve to a non-orphan inventory skill of the active project; draw `from` path → `to` path. Sheet “Depends on” lists joined names for outgoing `toId`s; “Used by” lists names for incoming `fromId`s. Related highlighting uses the same join. No create/delete edge controls.
- Dependency GET in flight or failed: map still renders; no arrows; show the existing memory-error chrome. Source switch refetches inventory, skills memory, categories, tags, and dependencies.
- Repository kind `dependencies` beside `categories` / `tags` / `skills` / `rules`. Zod fail closed. Cancelled wizard still must not create `.crucible/` when absent.

This spec **supersedes** Skills-map use of inventory `dependencies` (name matching). Agnostic discovery may still parse YAML for other tools; White Room inventory and map do not.

## Testing Decisions

- Envelope/install: first install writes empty `dependencies.json`; reinstall keeps records; skill mint still has no dependency field; invalid JSON throws, bytes unchanged. Prior art: `install-white-room.test.ts`, `sync-artifact-memory.test.ts`.
- Inventory: fixtures with frontmatter `dependencies` no longer put that array on skill objects. Prior art: `read-inventory.test.ts`.
- Serve: create/list/delete; duplicate pair 200 same id; self-loop 400; GET filters `projectId` and does not mint skills; PATCH create mints missing live skills then validates; unknown skill 404; orphan 409; other project left on disk; `GET /memory/dependencies.json` 403; invalid envelope 500; 405 Allow. Prior art: `serve.test.ts` (categories/tags HTTP).
- Map model: `dependencyEdges` / related-path fixtures pass edge records plus skill memory join, not `skill.dependencies` names; missing/orphan endpoints omitted. Page fetches `/api/memory/dependencies`. Prior art: `skills-map-model.test.ts`, `serve.test.ts` chrome.
- No browser tests for an editor.

## Out of Scope

- Dependency editor, drag-to-link, search prefixes for edges, header dependency counts.
- Seeding from frontmatter names. Writing `dependencies` back into `SKILL.md`.
- CLI catalog / install resolution of YAML dependencies.
- `dependsOnIds` on skill records. Edge metadata (kind, note, strength).
- Rules/docs edges. Hard-delete of skill memory rows.

## Further Notes

- Land after `white-room-memory-categories` so install already scaffolds categories and skill records already have `categoryId`.
- Trade-off: until the UI spec, a fresh map has no arrows. Accepted: no prod graph, no seed.
- Dangling edges (orphan or corrupt id) stay on disk and do not draw. They are not auto-deleted.
- PATCH skill-sync exists so create can 404/409 against live identity; GET stays a pure catalog read so listing edges is not a mint.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: `dependencies.json` edges; no skill field; no seed; inventory omits `dependencies`; map join without editor; GET no sync; PATCH syncs skills; idempotent pair; self-loop 400; cycles allowed; same `projectId`; dangling skip-at-join.
- 2026-12-24: Review vs HEAD working tree: HTTP/envelope/join match the spec. Search-menu / prefixed search / add-tag focusout in the same dirty tree are prior chrome, not this spec; left in place.
