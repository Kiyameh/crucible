Status: approved

## Problem Statement

Artifact memory lives as JSON under `.crucible/`. `serve.mjs` serves that folder as static files, so a browser can read `skills.json` without Zod or the repository. `GET /api/inventory` must stay a pure read. The dashboard and a future SaaS client need an async HTTP contract that syncs identity and exposes derived stale/orphan flags without persisting them.

This spec requires `white-room-memory-store`. It does not change inventory shape or chrome.

## Solution

Serve exposes memory only at `/api/memory/skills` and `/api/memory/rules`. GET loads the adapter, syncs the **active** overlay project, and returns a DTO. PATCH acknowledge updates `contentHash` to the live hash for one id in that project.

Static studio file serving refuses the `memory/` prefix. `/api/file` already allows only harness roots; it does not grow a memory exception.

Invalid envelope → HTTP 500 and no write.

## User Stories

1. As a project owner, I want `GET /api/memory/skills` to register new skills for the active source, so that opening the API is enough to mint UUIDs.
2. As a project owner, I want `GET /api/memory/rules` to do the same for rules.
3. As a project owner, I want GET to leave other `projectId` records untouched, so that switching source does not rewrite the host sidecar.
4. As a project owner, I want each DTO row to include `stale` and `orphan`, so that the client does not recompute hash policy.
5. As a project owner, I want `stale` and `orphan` omitted from the JSON files, so that disk stays the identity envelope.
6. As a project owner, I want PATCH with `{ "id" }` to acknowledge a non-orphan record, so that `stale` can clear.
7. As a project owner, I want acknowledge to refuse orphans, so that a missing file cannot reset a hash.
8. As a project owner, I want a missing or unknown `id` to 404, so that the client can tell “not in this source”.
9. As a project owner, I want invalid memory JSON to 500 without rewrite, so that a git conflict stays inspectable.
10. As a project owner, I want `GET /memory/skills.json` (and `rules.json`) forbidden as static, so that the adapter is the only reader.
11. As a developer, I want `/api/inventory` unchanged, so that inventory tests and clients keep a read-only contract.
12. As a developer, I want serve tests on temp projects, so that GET sync, PATCH, 500, and static deny are asserted without a browser.

## Implementation Decisions

- Public seams: `GET`/`PATCH` `/api/memory/skills`, `GET`/`PATCH` `/api/memory/rules`, static deny for `memory/**`. Handler calls `MetadataRepository` only.
- Active source: `activeProjectOf(loadWhiteRoomConfig)`. Disk root via `diskRootFor`. Inventory + sync use that source’s `id` as `projectId`.
- GET: `200` + JSON. Body:

```ts
type MemoryListResponse = {
  records: MemoryDto[]
}

type MemoryDto = {
  id: string
  projectId: string
  locator: string
  contentHash: string
  authorId: string
  createdAt: string
  updatedAt: string
  fields: Record<string, unknown>
  stale: boolean // locator matched; live SHA-256 !== contentHash
  orphan: boolean // no inventory path for this locator after sync
}
```

- GET order: records for the active `projectId` only, sorted by `locator` posix. Include orphans of that project. Omit other projects from the response; keep them on disk.
- PATCH body: JSON object `{ "id": string }`. No other fields in v1. Invalid JSON → 400. `id` missing/empty → 400.
- PATCH acknowledge: load + sync (same as GET) then, if `id` exists in the active project and is not orphan, set `contentHash` to the live file hash, `updatedAt` now, `authorId` `"local"`, persist, return that DTO (`stale: false`, `orphan: false`). Orphan → 409. Unknown id or wrong project → 404.
- Methods: GET and PATCH only. Other methods → 405 with `Allow: GET, PATCH`.
- Invalid envelope on GET or PATCH → 500, file unchanged.
- Static: `sendStudioStatic` treats a posix path equal to `memory` or prefixed `memory/` as 403. Do not add memory paths to `/api/file`.
- Loopback, port, and other `/api/*` routes unchanged.

## Testing Decisions

- Serve tests with a temp host (and optionally a second overlay project in config): GET mints records; second GET same `id` and `contentHash`; edit file → GET `stale: true` and disk hash unchanged; PATCH acknowledge → `stale: false` and disk hash matches; PATCH unknown id → 404; PATCH after delete (orphan) → 409; corrupt `skills.json` → 500 and same bytes; `GET /memory/skills.json` → 403; `GET /api/inventory` still has no memory side effects when memory GET was never called in that test; GET while `activeProjectId` is `user` does not rewrite host locators.
- Prior art: `serve.test.ts`.

## Out of Scope

- Envelope, rebind, install preserve (`white-room-memory-store`).
- Page scripts, loading banners, acknowledge button (`white-room-memory-dashboard`).
- Docs endpoints. PUT of `fields`. Auth.

## Further Notes

- GET is write-on-read for mint/rebind. That is the lazy-register contract. Inventory GET stays read-only on purpose.
- Acknowledge is the only command that updates `contentHash`.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: memory only via API; GET syncs active `projectId`; DTO ≠ file; PATCH acknowledge; static `memory/` denied.
- 2026-12-24: Issue 01 done. Serve exposes GET/PATCH `/api/memory/skills|rules`, DTO stale/orphan, static `memory/` 403.
