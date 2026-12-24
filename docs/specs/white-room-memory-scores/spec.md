Status: draft

## Problem Statement

Skill ratings live in the browser (`localStorage`), keyed by path. They do not survive a new origin, another machine, or a reinstall of the dashboard, and they ignore the UUID identity already stored in artifact memory. White Room has not shipped, so there is no vote history to migrate.

This spec requires `white-room-memory-http` and `white-room-memory-dashboard`. It does not add tags.

## Solution

Each skill memory record stores `scores` as an append-only list of integers 1–5. The Skills map reads and writes that list through `PATCH /api/memory/skills` (`appendScore`, `removeLastScore`). Mean and count stay derived in the client. Rules records do not gain `scores`. Envelope `version` stays `1`.

## User Stories

1. As a project owner, I want each confirmed skill rating persisted in artifact memory, so that scores survive a new browser origin.
2. As a project owner, I want ratings still 1–5 and append-only, so that the sheet contract I already use does not change.
3. As a project owner, I want Confirm on the skill sheet to append one score, so that a last-second change of mind does not write.
4. As a project owner, I want Remove last (after Confirm) to drop only the newest score, so that a mistaken rating can be undone.
5. As a project owner, I want consecutive identical scores allowed, so that many uses at the same value still count.
6. As a project owner, I want an empty list to mean unrated (dash, not zero), so that “never rated” stays distinct.
7. As a project owner, I want cards, sheet, Top rated, and header average to use memory scores, so that the board matches disk.
8. As a project owner, I want header average to stay the mean of per-skill means (installed skills with at least one score), so that a heavily used skill does not dominate.
9. As a project owner, I do not want scores copied from `localStorage`, so that this POC does not invent a migration.
10. As a project owner, I do not want the Skills map to read or write vote keys in `localStorage`, so that path-keyed votes cannot drift from UUIDs.
11. As a project owner, I want a new skill to start with an empty score list, so that mint does not invent ratings.
12. As a project owner, I want a locator match or unique-hash rebind to keep `scores`, so that a move or edit does not wipe history.
13. As a project owner, I want `stale` not to block scoring, so that I can rate a skill I just edited.
14. As a project owner, I want scoring a missing file (orphan) refused, so that a deleted skill cannot grow history.
15. As a project owner, I want Remove last on an empty list refused, so that a no-op is not a silent success.
16. As a project owner, I want Acknowledge to keep working with `{ "id" }` only, so that existing clients do not break.
17. As a project owner, I do not want rule records to carry `scores`, so that rules stay identity-only.
18. As a project owner, I want invalid score payloads rejected without writing, so that a bad PATCH cannot poison the envelope.
19. As a project owner, I want a skill file whose `scores` is not a list of 1–5 integers to fail closed (HTTP 500, no write), so that corrupt disk stays inspectable.
20. As a developer, I want envelope `version` to remain `1`, so that this POC does not pretend a shipped schema bump.
21. As a developer, I want the DTO to include `scores`, so that the client does not re-derive storage shape.
22. As a developer, I want mean and fill computed only in map-view functions, so that disk never stores a cached average.
23. As a developer, I want serve tests for append, remove-last, 400, 409, and rules-without-scores, so that the command matrix is asserted without a browser.
24. As a developer, I want Skills page tests/joins to take `scores` from the memory record, so that localStorage is not part of the seam.
25. As a project owner, I do not want Docs or Rules interiors to grow rating chrome, so that this stays a Skills vote persistence change.
26. As a project owner, I want a failed score PATCH visible on the sheet, so that a 409/400 is not a no-op click.
27. As a project owner, I want score actions disabled while memory is loading, so that I cannot append before mint.
28. As a project owner, I want `authorId` `"local"` and `updatedAt` now on a successful score write, so that timestamps match acknowledge.

## Implementation Decisions

- Public seams: skill memory record shape, `PATCH /api/memory/skills` command body, Skills map persistence. Inventory and `/api/inventory` stay read-only. Static `/memory/**` stays 403.
- Envelope `version` remains `1` for skills and rules.
- Skill records (strict) add required `scores: number[]`. Mint writes `[]`. Locator match does not touch `scores`. Unique-hash rebind copies `scores` with the UUID.
- Rule records stay without `scores`. A rules envelope that contains `scores` on a record is invalid (fail closed).
- Each score is an integer 1–5. Empty list is valid. Zod fail closed on load and save: wrong type, out of range, or non-integer invalidates the whole envelope; adapter does not write.
- DTO for skills includes `scores` (the stored list). `stale` / `orphan` / identity fields unchanged. Mean, count, and star fill are not in the DTO.
- `PATCH /api/memory/skills` body is a JSON object:
  - `{ "id" }` or `{ "id", "op": "acknowledge" }` — existing acknowledge (non-orphan; set `contentHash` to live hash).
  - `{ "id", "op": "appendScore", "value": n }` — `n` integer 1–5; append; persist; return DTO with `stale` unchanged except hash policy as today.
  - `{ "id", "op": "removeLastScore" }` — pop last; persist.
- Unknown `op` → 400. Missing/empty `id` or invalid JSON → 400. `appendScore` without integer `value` in 1–5 → 400. Extra fields beyond the op’s contract → 400.
- Unknown id or wrong `projectId` → 404. Orphan id on acknowledge, `appendScore`, or `removeLastScore` → 409. `removeLastScore` when `scores.length === 0` → 409 (no write).
- GET still syncs the active project then lists DTOs. PATCH still syncs first, then applies the op.
- `PATCH /api/memory/rules` stays acknowledge-only (`{ "id" }`). Score ops on rules → 400.
- Client: drop `harness_studio_votes_v1` / `v2` reads and writes. Join `scoreFor` input from `record.scores` (path via existing memory join). Confirm / Cancel / Remove last UX unchanged; Confirm of add-pending PATCHes `appendScore`; Confirm of remove-pending PATCHes `removeLastScore`. One in-flight PATCH; ignore double-clicks. Pending stays UI-only until Confirm.
- Memory in flight or memory error: rating Confirm disabled; inventory still renders. PATCH failure text stays on the sheet (`Memory failed` or HTTP body), same pattern as Acknowledge.
- `fields` stays `{}` on mint; this spec does not put scores in `fields`.

```ts
type SkillMemoryRecord = {
  id: string
  projectId: string
  locator: string
  contentHash: string
  authorId: string
  createdAt: string
  updatedAt: string
  fields: Record<string, unknown>
  scores: number[]
}

type MemoryPatchBody =
  | { id: string; op?: "acknowledge" }
  | { id: string; op: "appendScore"; value: number }
  | { id: string; op: "removeLastScore" }
```

## Testing Decisions

- Envelope/sync: mint skill has `scores: []`; second sync keeps scores after byte edit; rebind keeps scores; rule mint has no `scores` key; invalid scores fail parse and leave file bytes unchanged. Prior art: `sync-artifact-memory.test.ts`.
- Serve: GET DTO includes `scores`; append 1–5 grows the list and `updatedAt`; append 0/6/1.5/missing → 400 file unchanged; remove-last pops; remove-last on `[]` → 409; orphan score op → 409; `{ id }` still acknowledges; rules PATCH with `appendScore` → 400. Prior art: `serve.test.ts`.
- Map model: `scoreFor` / sort / header mean still over a `number[]` (now sourced from memory in the page). Join helper may expose `scores` from the DTO. Do not assert `localStorage` in Node. Prior art: `skills-map-model.test.ts`.
- HTML landmarks for Confirm / Cancel / Remove last stay. Do not pixel-test stars.

## Out of Scope

- Import or dual-write of `localStorage` votes.
- Tags, `tagIds`, `tags.json`.
- Docs memory. Ratings UI redesign. Editing non-last scores. Showing a full history list.
- Envelope version bump. SaaS author table. Storing mean on disk.

## Further Notes

- Replaces the storage clause of `crucible-studio-skill-ratings` (localStorage `path → number[]`). Sheet pending state, scale 1–5, mean-of-means, and Top rated order stay.
- Trade-off: GET remains write-on-read for mint; the first map load still dirties git when new skills exist. Score arrays then change git on each Confirm.
- Assumption: White Room has not shipped; wiping client votes is acceptable.
- Tags (`white-room-memory-tags`) will add `tagIds` on the same skill record after this spec.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: `scores` on skill records; envelope v1; no localStorage migration; PATCH `op`; rules without `scores`; fail closed; 409 empty remove / orphan; stale allowed.
