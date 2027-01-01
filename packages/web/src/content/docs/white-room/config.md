---
title: "config.json"
description: "Schema, profiles, and ignored skillsLayout. Path: .crucible/config.json."
sidebar:
  order: 6
---

Schema `version: 1`. Path: `.crucible/config.json`. The CLI writes it after the copy. Shipped `tree/` does not include it.

```json
{
  "version": 1,
  "activeProjectId": "host",
  "projects": [
    {
      "id": "host",
      "kind": "host",
      "label": "my-project",
      "profile": "cursor",
      "skillsRoot": ".cursor/skills",
      "rulesRoot": ".cursor/rules",
      "docsRoot": "docs"
    },
    {
      "id": "user",
      "kind": "user",
      "label": "User",
      "profile": "cursor",
      "root": "/Users/you/.cursor",
      "skillsRoot": "skills",
      "rulesRoot": "rules",
      "docsRoot": "docs"
    }
  ]
}
```

## Project fields

| Field | Use |
| --- | --- |
| `id` | Key. Host = `"host"`. User = `"user"`. |
| `kind` | `host` \| `user` \| `linked`. |
| `label` | Name in the selector. |
| `profile` | `cursor` \| `claude` \| `other`. |
| `skillsRoot`, `rulesRoot`, `docsRoot` | Relative to the source disk. |
| `indexFile` | `CLAUDE.md` or `AGENTS.md` on claude/other. |
| `root` | Absolute. Required on user and linked. Absent on host. |

HTTP: `GET|PATCH /api/config`, `GET|PATCH /api/projects`, `GET /api/project` (`{ name }`).

Invalid JSON: throw `Invalid White Room config:` **before** reinstall. See [Install](/white-room/install).

## Profiles

Host defaults: see [Sources](/white-room/sources). `--agent` on reinstall resets only the **host** overlay.

User and linked are not reset by `--agent`.

## `skillsLayout`

The parser accepts `skillsLayout` and ignores it. Writes omit it. Settings does not expose a control. Discovery does not change because of that field.

Next: [Sources](/white-room/sources) · [Memory](/white-room/memory)
