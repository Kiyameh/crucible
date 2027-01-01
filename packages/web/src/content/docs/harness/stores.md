---
title: "Stores"
description: "Context templates from the CLI. Knowledge and specs are created by the agent."
sidebar:
  order: 5
---

Three stores. The CLI only copies context templates. The agent creates knowledge and specs when needed.

| Store | Where | Who writes | Skill |
| --- | --- | --- | --- |
| Context | `docs/context/` | CLI (if it chooses the `.md`) and agent (`to-context`) | `context-store` |
| Knowledge | `docs/GLOSSARY.md`, `docs/adr/` | Agent (`to-knowledge`) | `knowledge-store` |
| Specs | `docs/specs/` (features + `_inbox/`) | Agent (`to-spec`) | `specs-store` |

## Context

Templates in `packages/harness/docs/context/`. All ship empty (0 bytes) on purpose. Copying one creates the slot. Routers treat empty as "no convention".

`--docs` uses `domain/filename` without `.md`. Example: `logic/fetching`.

**ecosystem/** `repository`, `commands`, `tech-stack`, `folder-structure`, `rendering-mode`, `deployment`, `environment`

**logic/** `data-modeling`, `fetching`, `authentication`, `error-handling`

**interface/** `design-system`, `assets`, `routing`, `i18n`, `responsiveness`, `performance`

**dx/** `code-validation`, `ai-harness`, `testing`, `observability`

**styling/** `theme`, `layout`, `components`, `content`

A `.md` with content is not overwritten. Unselected = absent. The CLI does not create empty domain dirs.

## Knowledge and specs

The CLI **does not** copy `docs/GLOSSARY.md`, `docs/adr/`, or `docs/specs/`. They are not in the picker.

The harness tree includes an empty `docs/GLOSSARY.md`. Install does not take it to the consumer.

The agent creates those files via `knowledge-store` and `specs-store` when the work asks for them (lazy).

`propose` does not include docs either.

Next: [Rules](/harness/rules) · [Skills](/harness/skills)
