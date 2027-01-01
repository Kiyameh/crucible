---
title: "Sources"
description: "host, user, and linked. One active inventory. No merge."
sidebar:
  order: 4
---

A source is a tree on disk that the dashboard reads. There are three kinds. The active inventory is one. White Room does not mix sources.

| kind | Disk | Can it be deleted? |
| --- | --- | --- |
| `host` | Root of the project being served (`--target` or parent of `.crucible/`) | no |
| `user` | Absolute overlay under `~/.cursor`, `~/.claude`, or `~/.agents` | no |
| `linked` | Another workspace, absolute `root` | yes |

The UI selector changes `activeProjectId`. `GET /api/inventory` reads only that source.

## Protected

Host and user are not deleted. A `PATCH` that tries to remove them fails.

Linked can be removed. Add linked: Settings or `PATCH /api/config` with `addLinked: { root, label?, profile? }`.

A duplicate `root` on disk is rejected.

`id: "local"` / `activeProjectId: "local"` migrates to `host`.

## Overlay

Each source has `profile` (`cursor` / `claude` / `other`) and relative roots:

| profile | skills | rules | docs | index |
| --- | --- | --- | --- | --- |
| cursor | `.cursor/skills` | `.cursor/rules` | `docs` | — |
| claude | `.claude/skills` | `.claude/rules` | `docs` | `CLAUDE.md` |
| other | `.agents/skills` | `.agents/rules` | `docs` | `AGENTS.md` |

User uses `skills` / `rules` / `docs` relative to `~/.cursor|claude|agents`.

Changing profile reapplies those defaults. There is no abort for lockfile. The profile must match destinations **by overlay**, not by `crucible-lock.json`.

`/api/file` only serves roots and indexes of the active source. A path outside that allowlist returns 403.

Next: [config.json](/white-room/config) · [Panels](/white-room/panels)
