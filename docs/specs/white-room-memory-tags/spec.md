Status: draft

## Problem Statement

Skills have no owner-controlled vocabulary in White Room. Grouping on the map is observed disk (`category`), not labels the project owner chooses. Artifact memory has identity and (after scores) vote history, but nowhere to store a tag catalog or assignments that survive reinstall of the dashboard tree.

This spec requires `white-room-memory-scores`. It does not ship tag chrome (design arrives later).

## Solution

White Room keeps a **tag catalog** sidecar `.crucible/memory/tags.json`. Each tag has a UUID, the overlay `projectId`, and a trimmed label unique per project (case-insensitive). Skill records gain `tagIds`. Catalog CRUD is `GET`/`PATCH /api/memory/tags`. Assignment is `addTag` / `removeTag` on `PATCH /api/memory/skills`. Delete of a tag strips that id from skill records of the same `projectId`. Install writes an empty tags envelope and still preserves `memory/`.

## User Stories

1. As a project owner, I want a tag catalog stored under `.crucible/memory/`, so that labels survive dashboard reinstall.
2. As a project owner, I want each tag to have a UUID not derived from the label, so that a rename does not mint a new tag.
3. As a project owner, I want tags scoped to the active overlay project, so that host and user vocabularies do not mix.
4. As a project owner, I want to create a tag with a label, so that I can name a bucket before assigning it.
5. As a project owner, I want to rename a tag by id, so that assignments keep the same UUID.
6. As a project owner, I want to delete a tag, so that retired labels leave the catalog.
7. As a project owner, I want delete to remove that id from skills of the same project, so that skill records do not dangle.
8. As a project owner, I want duplicate labels in the same project rejected (trim, case-insensitive), so that “Foo” and “foo” are one name.
9. As a project owner, I want an empty or whitespace-only label rejected, so that the catalog cannot store blank names.
10. As a project owner, I want to add a catalog tag to a skill, so that assignment is explicit.
11. As a project owner, I want to remove a tag from a skill, so that assignment is not append-only.
12. As a project owner, I want add when the id is already present to succeed without a second write, so that retries are safe.
13. As a project owner, I want remove when the id is absent to succeed without a write, so that retries are safe.
14. As a project owner, I want add/remove of an unknown or other-project tag id refused, so that I cannot assign a host tag to a user skill.
15. As a project owner, I want assignment on an orphan skill refused, so that a deleted file cannot change `tagIds`.
16. As a project owner, I want new skills to mint `tagIds: []`, so that assignment starts empty.
17. As a project owner, I want locator match and unique-hash rebind to keep `tagIds`, so that a move does not drop labels.
18. As a project owner, I want GET of the catalog to list only the active `projectId`, sorted by label, so that the client does not filter.
19. As a project owner, I want GET of tags not to mint skill records, so that opening tags is not a skill sync.
20. As a project owner, I want static `/memory/tags.json` forbidden, so that Zod and the repository stay the only reader.
21. As a project owner, I want first install to write an empty tags envelope, so that git and preserve have a known file.
22. As a project owner, I want reinstall to restore `tags.json` with the rest of `memory/`, so that the catalog survives tree replace.
23. As a project owner, I do not want a tag picker in this spec, so that chrome waits for the forthcoming design.
24. As a project owner, I do not want tags on rules or docs, so that only skills carry `tagIds`.
25. As a developer, I want fail closed on invalid tags JSON, so that a merge conflict cannot poison the next write.
26. As a developer, I want `authorId` `"local"` and ISO-8601 UTC timestamps on tag writes, so that tags match skill memory metadata.
27. As a developer, I want serve tests for create/rename/delete, uniqueness, cascade, isolation, and skill assignment ops, so that the matrix is asserted without a browser.
28. As a project owner, I want other `projectId` tag records left on disk when I GET/PATCH as another source, so that switching source does not rewrite the other catalog.

## Implementation Decisions

- Public seams: tags envelope + repository kind `tags`; skill record `tagIds`; `GET`/`PATCH /api/memory/tags`; additional `op` values on `PATCH /api/memory/skills`. No Skills/Rules/Docs page scripts in this spec.
- Disk: `.crucible/memory/tags.json`. Same static deny prefix `memory/` as today (no extra allow-list). `/api/file` does not grow a tags exception.
- Envelope `version: 1`, map keyed by tag UUID:

```ts
type TagEnvelope = {
  version: 1
  records: Record<string, TagRecord>
}

type TagRecord = {
  id: string // UUID, same as the map key
  projectId: string
  label: string // trimmed, non-empty
  authorId: string
  createdAt: string
  updatedAt: string
}

// Skill records (in addition to scores from white-room-memory-scores)
tagIds: string[]
```

- UUID: `crypto.randomUUID()`. Label uniqueness: among records with the same `projectId`, compare `label` with trim + case-insensitive (`localeCompare` sensitivity not required; ASCII/Unicode case fold via lowercasing the trimmed string). Uniqueness does not span projects.
- Install: empty tags envelope if the file is missing (`records: {}`). Existing preserve of the whole `memory/` folder already restores `tags.json` when present.
- Skill mint writes `tagIds: []`. Locator match does not touch `tagIds`. Rebind keeps `tagIds`. Rules records must not include `tagIds`.
- `GET /api/memory/tags`: load tags envelope (do not call skill/rule sync). 200 `{ records: TagDto[] }` for the active `projectId` only, sorted by `label` posix/localeCompare. Tag DTO is the record fields (no `stale`/`orphan`). Invalid envelope → 500, no write.
- `PATCH /api/memory/tags` body JSON with `op`:
  - `createTag` `{ "op": "createTag", "label": string }` — trim; empty → 400; duplicate in project → 409; mint UUID; `authorId` `"local"`; timestamps now; persist; return that tag.
  - `updateTag` `{ "op": "updateTag", "id": string, "label": string }` — missing/wrong project → 404; trim/empty → 400; duplicate vs another tag in the project → 409; same label after normalize may no-op persist skip; set `label`, `updatedAt`, `authorId`.
  - `deleteTag` `{ "op": "deleteTag", "id": string }` — missing/wrong project → 404; drop the tag; strip `id` from `tagIds` of **skill** records with that `projectId` only; persist both envelopes if skill records changed; 200 with `{ "id" }` or the deleted record.
- Unknown tags `op`, invalid JSON, missing fields → 400. Methods other than GET/PATCH → 405 `Allow: GET, PATCH`.
- Skill PATCH (extends scores spec):
  - `{ "id", "op": "addTag", "tagId": string }` — skill missing/wrong project → 404; orphan → 409; tag missing or `tag.projectId !== skill.projectId` → 404; if `tagId` already in `tagIds`, 200 no write; else append, `updatedAt`, `authorId`, persist.
  - `{ "id", "op": "removeTag", "tagId": string }` — skill missing/wrong project → 404; orphan → 409; if `tagId` not in `tagIds`, 200 no write (do not require the tag to still exist in the catalog); else remove one matching id, persist.
- Score and acknowledge ops unchanged. `addTag`/`removeTag` on `/api/memory/rules` → 400.
- Repository: FS adapter gains `tags` beside `skills` / `rules`. Zod at the adapter boundary. UI does not import `fs` or Zod (no UI in this spec).
- Cancelled wizard: still must not create `.crucible/` when it was absent.

## Testing Decisions

- Envelope/install: first install writes empty `tags.json`; second install keeps catalog records; skill mint has `tagIds: []`; rebind keeps `tagIds`; invalid tags JSON throws and bytes unchanged. Prior art: `install-white-room.test.ts`, `sync-artifact-memory.test.ts`.
- Serve: create/list/update/delete; duplicate label 409; empty label 400; GET filters `projectId`; delete strips `tagIds` only for that project; addTag/removeTag idempotent; unknown tagId 404; orphan assignment 409; `GET /memory/tags.json` 403; GET tags does not create skill records if skills GET was never called. Prior art: `serve.test.ts`.
- No browser tests for a tag picker.

## Out of Scope

- Tag UI, colors, slugs, icons, map filters, or `setTagIds`.
- Rules/docs tags. Prune of unused tags beyond explicit delete. SaaS adapter.
- Changing inventory `category`. Migrating labels out of frontmatter.

## Further Notes

- Depends on skill records already having `scores` (`white-room-memory-scores`). Do not land this spec first.
- Trade-off: catalog is a second envelope instead of `fields` on skills so rename/delete is one row, not N skill writes for the label string.
- Assumption: GET tags is a pure catalog read (plus 500 on corrupt file). Skill mint still happens on GET skills.
- A later dashboard spec will consume these routes; this spec only guarantees the HTTP contract.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: `tags.json` catalog; `tagIds` on skills; per-`projectId`; UUID; unique label; PATCH ops; cascade delete; idempotent add/remove; install scaffold; no UI in v1 of this feature.
