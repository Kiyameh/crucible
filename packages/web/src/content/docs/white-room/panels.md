---
title: "Panels"
description: "Skills, Rules, Docs, and Settings. Chrome title is Crucible."
sidebar:
  order: 5
---

Four surfaces. Routes: `/` Skills, `/rules.html`, `/docs.html`, `/settings.html`. Chrome title: Crucible.

## Skills

Map in columns. Columns follow **memory** categories, not CLI phases.

Each skill opens a sheet:

- Score 1–5 (local vote, sidecar).
- Tags.
- Acknowledge if the content is stale.
- Manage categories and relations.

Skills inventory: `SKILL.md` at depth 1–3 under `skillsRoot`. Depth 0 and >3 are omitted. `.hidden` names are skipped.

The inventory DTO does not carry `category`, `dependencies`, or `phase`. That lives in memory.

## Rules

Recursive `.md` / `.mdc` list under `rulesRoot`, plus `CLAUDE.md` / `AGENTS.md` / `indexFile`. Unique by path.

Scope from frontmatter: always, glob, or unscoped. Acknowledge same as skills.

## Docs

Any `.md` under `docsRoot`, at any depth. Sidebar: first path segment. Tree + preview + Expand.

There are no glossary / specs / adr buckets. It is generic markdown. Docs have no memory.

## Settings

Overlay: Cursor / Claude / Other profile, roots, user root, add/remove linked, reset memory (scores, categories, relations, tags). Help cards.

## Theme

The appearance button cycles system → dark → light. It persists in `localStorage` with key `harness_studio_appearance` on origin `http://127.0.0.1:4320`.

It does not travel in `config.json`. Another port or origin does not share the value.

Next: [config.json](/white-room/config) · [Memory](/white-room/memory)
