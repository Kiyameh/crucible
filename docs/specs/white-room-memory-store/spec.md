Status: approved

## Problem Statement

White Room inventories skills and rules from disk on every read. Identity is the posix path. A rename, a `skillsRoot` change, or a future SaaS host makes that identity unusable. Overlay config and browser ratings do not store a stable id or a registered content version. Reinstall deletes all of `.crucible/` except `config.json`.

This spec requires `white-room-agent-layouts` (overlay, `projects[]`) and current inventory paths. It does not change Crucible CLI or lockfiles.

## Solution

White Room keeps an **artifact memory** sidecar under `.crucible/memory/`. Skills and rules each have one JSON file. Docs have no memory.

The sidecar is the source of UUID identity, registered `contentHash`, timestamps, `authorId`, and an empty `fields` object. Disk remains the source of the artifact bytes. `readInventory` stays a pure disk read.

A `MetadataRepository` port owns all memory reads and writes. Only an FS adapter imports `fs`. Every port method returns a `Promise`. Zod validates the envelope at the adapter boundary. Invalid JSON does not get overwritten.

Install writes empty envelopes when the files are missing. Reinstall copies `.crucible/memory/` aside, replaces the tree, then restores that folder.

## User Stories

1. As a project owner, I want each observed skill to receive a UUID in `skills.json`, so that identity survives a folder rename.
2. As a project owner, I want each observed rule to receive a UUID in `rules.json`, so that rules share the same identity rules as skills.
3. As a project owner, I do not want that UUID written into `SKILL.md` or rule files, so that inventory stays read-only on harness files.
4. As a project owner, I want the locator to be overlay `projectId` plus posix path relative to that source’s disk root, so that host and linked trees do not collide.
5. As a project owner, I want `contentHash` stored at registration and left frozen on later observes, so that an edit can mark the artifact stale.
6. As a project owner, I want `contentHash` independent of skill frontmatter `version`, so that catalog version and registered bytes stay distinct.
7. As a project owner, I want a unique orphan with the same hash rebound to a new locator, so that a move does not mint a second UUID.
8. As a project owner, I want zero or several orphans with that hash to mint a new UUID, so that identical copies do not merge.
9. As a project owner, I want unmatched records kept, so that a deleted file can still rebind later.
10. As a project owner, I want empty envelopes created on install, so that git and preserve have a known folder.
11. As a project owner who reinstalls White Room, I want `memory/` restored after the tree copy, so that UUIDs survive.
12. As a developer, I want `readInventory` never to write memory, so that inventory GET stays a read.
13. As a developer, I want `fs` only inside the memory adapter, so that a later HTTP adapter can replace local JSON.
14. As a developer, I want Zod on every load and save, so that a merge conflict cannot poison the next write.
15. As a developer, I want `authorId` `"local"` and ISO-8601 UTC timestamps, so that a SaaS user table can map later.
16. As a developer, I want tests on temp fixtures that are not this harness’s folder names, so that identity rules are not tied to Crucible taxonomy.

## Implementation Decisions

- Public seams: `MetadataRepository` (async), FS adapter, Zod envelope, install preserve of `.crucible/memory/`. Inventory and `/api/inventory` are unchanged.
- Paths (posix, under the host project that contains `.crucible/`):
  - `.crucible/memory/skills.json`
  - `.crucible/memory/rules.json`
- Envelope (both files, `version` is the envelope schema, not skill metadata):

```ts
type MemoryEnvelope = {
  version: 1
  records: Record<string, MemoryRecord>
}

type MemoryRecord = {
  id: string // UUID, same as the map key
  projectId: string // overlay project id (`host`, `user`, `linked-…`)
  locator: string // posix path relative to that source disk root
  contentHash: string // lowercase hex SHA-256
  authorId: string
  createdAt: string // ISO-8601 UTC, `…Z`
  updatedAt: string
  fields: Record<string, unknown> // v1 writes `{}`
}
```

- UUID: `crypto.randomUUID()`. Sidecar only. Map key equals `id`.
- Hash input: UTF-8 bytes of the whole file. Algorithm: SHA-256, hex, no algorithm prefix. Skill file is `<locator>/SKILL.md`. Rule file is `locator` (the `.md` / `.mdc` / index file). Frontmatter `version` is not hashed separately and is not stored on the record.
- `authorId` on every write in this POC: `"local"`. No free-text author names.
- Timestamps: `new Date().toISOString()` (UTC, millisecond `Z`).
- Sync (called by HTTP in `white-room-memory-http`, not by `readInventory`):
  1. Load envelope with Zod. Missing file → empty `records`, then persist after sync.
  2. Inventory the active source only (`readInventory` on that disk root + overlay).
  3. Locator match: `(projectId, locator)` against current inventory paths. Same UUID. Do not write `contentHash`. Live hash vs stored hash is a derived `stale` flag for the API, not a disk field.
  4. Else rebind: among records with this `projectId` whose locator is not in the current inventory, if exactly one has `contentHash` equal to the live hash, set `locator`, `updatedAt`, `authorId`. Leave `contentHash` and `id`.
  5. Else mint: new UUID, store live hash as `contentHash`, `fields: {}`, timestamps now.
  6. Records that still match no inventory path stay on disk (orphans). Sync does not delete.
  7. Persist only if the envelope is valid and the in-memory records changed.
- Zod: fail closed. Invalid JSON or schema → throw; adapter does not write. `fields` is an object (empty in v1). Envelope `version` must be `1`.
- Port lives with the shipped dashboard tree (consumer runtime is `.crucible/` with no package `node_modules`). Vendor Zod into `tree/` (or an equivalent runtime validator that implements this schema). UI scripts do not import `fs` or Zod.
- Install (`runCli` / `installWhiteRoom`):
  1. If `.crucible/memory/` exists, copy it aside.
  2. Replace `.crucible/` with `tree/`.
  3. Restore the aside folder when present.
  4. Write empty envelopes for any missing `skills.json` / `rules.json`.
  5. Write `config.json` as today.
- Cancelled wizard: still must not create `.crucible/` when it was absent (existing cancel contract).

## Testing Decisions

- Repository tests on temp dirs: mint on first sync; locator match does not change `id` or `contentHash`; edit bytes → same id, stored hash unchanged; move file to new locator with identical bytes → same id, locator updated; two identical new files → two UUIDs; delete file → record remains; invalid JSON throws and file bytes unchanged; `readInventory` does not create `memory/`.
- Hash tests: skill hashes `SKILL.md` inside the folder path; rule hashes the rule file; changing frontmatter `version` changes the hash; two files with the same bytes share a hash.
- Install tests: second `runCli` without `--agent` keeps previous `skills.json` records; extra stale files under old `.crucible/` (except `config.json` and `memory/`) are gone; first install writes empty envelopes; wizard cancel still leaves no `.crucible/` when it did not exist.
- Fixtures use non-Crucible folder names. Prior art: `install-white-room.test.ts`, `read-inventory.test.ts`.

## Out of Scope

- HTTP routes, static deny, and DTO `stale` / `orphan` (`white-room-memory-http`).
- Dashboard fetch, loading UI, acknowledge button (`white-room-memory-dashboard`).
- Docs memory. Ratings `localStorage`. Writing UUID into harness frontmatter.
- Prune command. SaaS HTTP adapter. `fields` schema beyond `{}`.
- Changing inventory discovery.

## Further Notes

- Depends on overlay `projectId` from `white-room-multi-repo` / layouts (`host`, `user`, linked ids).
- Agnostic discovery still supplies locators (`skill.path` is the skill folder; rule `path` is the file).
- Trade-off: sidecar UUID plus hash rebind handles moves without writing harness files. Byte-identical copies never share an id.
- Assumption: sync runs only for the active overlay project; other `projectId` records in the same file stay untouched.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: sidecar UUID; frozen hash; unique-hash rebind; keep orphans; install scaffold + preserve `memory/`; `readInventory` read-only; Zod at adapter; `authorId` `local`; ISO UTC; `fields: {}`.
- 2026-12-24: Issues 01 and 02 implemented in white-room tree/install. Spec approved.
