---
title: "Memory"
description: "Sidecar in .crucible/memory/. Docs have no memory."
sidebar:
  order: 7
---

Memory is a sidecar in `.crucible/memory/`. It is not part of the harness. A reinstall restores it whole.

## Files

Envelopes `{ version: 1, records: {} }`:

| File | What it stores |
| --- | --- |
| `skills.json` | Scores, tags, category, acknowledge per skill. |
| `rules.json` | The same for rules. |
| `tags.json` | Tag catalog. |
| `categories.json` | Category catalog for the map. |
| `dependencies.json` | Relations between skills. |

Docs have no memory.

`GET /api/inventory` does not create these files.

## HTTP

`GET` and `PATCH`:

- `/api/memory/skills`
- `/api/memory/rules`
- `/api/memory/tags`
- `/api/memory/categories`
- `/api/memory/dependencies`

`GET` does mint / rebind / orphan against the active inventory. `projectId` is the overlay id.

Scores: 1–5. Tags and categories live in the sidecar catalog, not in the skill YAML. Relations come from `dependencies.json`, not from the `dependencies` field in `SKILL.md`.

## Static 403

Requesting `memory` or `memory/` as static returns 403. Use the `/api/memory/*` routes.

`/api/file` also does not serve the sidecar.

## Reset

Settings can empty scores, categories, relations, and tags. That overwrites the envelopes. The skills tree on disk is not touched.

Next: [Panels](/white-room/panels) · [Install](/white-room/install)
