---
name: context-store
description: "Repository storage adapter and format conventions for reading, creating, and updating project characteristics under docs/context/."
metadata:
  version: "1.0.0"
  updated: "2026-12-19"
  dependencies: ""
  category: documentation
---

# Context Store

Project characteristics for this repository live under `docs/context/`. This skill defines **where and how** they are stored, read, and formatted.

Project context files are the technical and visual source of truth for stack, architecture, interface, DX, and styling conventions. Always-on rules (`.cursor/rules/*.mdc`) may **route** to them; they must not duplicate their contents.

## Directory Layout

Canonical tree. Filenames are fixed. Do not invent sibling files or folders.

```text
docs/context/
├── ecosystem/                      # Foundations: repo, stack, runtime, ops
│   ├── repository.md
│   ├── commands.md
│   ├── tech-stack.md
│   ├── folder-structure.md
│   ├── rendering-mode.md
│   ├── deployment.md
│   └── environment.md
├── logic/                          # Data, fetching, auth, errors
│   ├── data-modeling.md
│   ├── fetching.md
│   ├── authentication.md
│   └── error-handling.md
├── interface/                      # UI engineering: assets, routing, performance
│   ├── design-system.md
│   ├── assets.md
│   ├── routing.md
│   ├── i18n.md
│   ├── responsiveness.md
│   └── performance.md
├── dx/                             # Validation, AI, tests, telemetry
│   ├── code-validation.md
│   ├── ai-harness.md
│   ├── testing.md
│   └── observability.md
└── styling/                        # Visual tokens, layout, components, content
    ├── theme.md                    # Brand, color, type, spacing, elevation, borders, modes
    ├── layout.md                   # Grid, breakpoints, page composition
    ├── components.md               # Buttons, forms, navigation, feedback, overlays
    └── content.md                  # Voice, density, icons, imagery, assets
```

Always-on routers map task topics to these paths:

- `.cursor/rules/project-context.mdc` → `ecosystem/`, `logic/`, `interface/`, `dx/`
- `.cursor/rules/style-context.mdc` → `styling/`

If you add or rename a topic, update the matching router in the same change.

## Mandatory file format

- Markdown. No frontmatter.
- One topic per canonical file.
- Imperative, opinionated, short. Lead with the rule, not the rationale.
- English (same as other source artifacts).
- Prefer a bold lead-in plus one or two sentences:

```md
**Strict Linting:** All generated code must pass standard linter rules.

**TypeScript:** Always use TypeScript with `strict: true`. The use of `any` is forbidden.
```

- Update in place. These files are living conventions, not append-only history.
- Strip secrets, environment-specific URLs, and values that belong in `.env`.

## What belongs here

| Put in `docs/context/`                                                   | Put elsewhere                                                                |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Project-specific stack, layout, and engineering conventions              | Ubiquitous language → `knowledge-store` (`docs/GLOSSARY.md`)                 |
| How this repo fetches, authenticates, tests, deploys                     | Architectural _why_ / trade-offs → `knowledge-store` (`docs/adr/`)           |
| Interface engineering and DX choices that agents must follow when coding | Feature behavior and tickets → `specs-store` (`docs/specs/`)                 |
| Visual tokens, layout, component look, and content tone                  | Accessibility → skill `accessibility-guidelines`                             |
|                                                                          | Naming → skill `naming-conventions`                                          |
|                                                                          | Generic clean-code / agent behavior → `clean-code.mdc`, `clean-workflow.mdc` |

A file that restates a general programming rule already in `clean-code.mdc` does not belong here unless this project **narrows or overrides** it.

## Lazy Initialization Rules

- **Missing or empty = no project-specific rule.** Do not invent conventions, halt, or ask the user to fill the file.
- **Create content lazily:** Never write placeholder prose. An empty file may already exist as a slot in the canonical map; leave it empty until a real characteristic is decided.
- **Do not add new topics** unless the user asks. New files require a matching router line.

## Standard Operations

- **Read Project Context:** From the current task, pick the matching topics in the layout (or follow the router). Read **only** those files. Skip empty files. Do not load the whole tree.
- **Upsert Characteristic:** Write the decision into the single canonical file for that topic. Create the file (and its area folder) only if it is missing **and** there is content to store.
- **Move a misplaced rule:** If a convention is sitting in `project-context.mdc`, `style-context.mdc`, or another context file, relocate it to the matching canonical path and leave a router pointer—not a copy.
- **Resolve conflicts:** If two context files disagree, treat the file whose topic owns the rule as source of truth, fix the other, and surface the clash to the user when the intent is unclear.
