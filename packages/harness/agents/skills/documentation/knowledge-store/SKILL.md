---
name: knowledge-store
description: "Repository storage adapter and format conventions for reading, creating, and updating docs/GLOSSARY.md and docs/adr/."
metadata:
  version: "1.0.0"
  updated: "2026-12-19"
  dependencies: ""
  category: documentation
---

# Knowledge Store

Canonical domain vocabulary and Architecture Decision Records (ADRs) for this repository live under `docs/`. This skill defines **where and how** they are stored, read, and formatted—not how interviews are conducted.

## Reference Docs

- [references/glossary-format.md](references/glossary-format.md): Structure and rules for `GLOSSARY.md`.
- [references/adr-format.md](references/adr-format.md): Template and lifecycle rules for `docs/adr/<NNNN>-<slug>.md`.

## Directory Layout

```text
docs/
├── GLOSSARY.md                     # Ubiquitous language (pure domain terms, zero code details)
├── adr/                            # Immutable architectural decisions
│   ├── 0001-<decision-slug>.md
│   └── 0002-<decision-slug>.md
└── specs/                          # Managed by specs-store

```

## Lazy Initialization Rules

- **Create files lazily:** Never scaffold empty placeholders upfront.
- Create `docs/GLOSSARY.md` only when the first canonical term is resolved.
- Create `docs/adr/` and the first `0001-<slug>.md` file only when the first ADR is approved.

## Standard Operations

- **Read Knowledge Context:** Read `docs/GLOSSARY.md` and list/read `docs/adr/*.md` to align vocabulary and respect historical constraints.
- **Upsert Glossary Term:** Add or update a term in `docs/GLOSSARY.md` alphabetically following [references/glossary-format.md](references/glossary-format.md). Strip all file paths, database columns, and implementation details.
- **Publish ADR:** Determine the next zero-padded 4-digit sequence (`0001`, `0002`...) in `docs/adr/` and write `docs/adr/<NNNN>-<slug>.md` following [references/adr-format.md](references/adr-format.md).
- **Supersede ADR:** Never silently rewrite an accepted ADR's reasoning. To reverse a decision, create a new ADR (`Status: accepted`) and update the old ADR's status line to `Status: superseded by NNNN`.
