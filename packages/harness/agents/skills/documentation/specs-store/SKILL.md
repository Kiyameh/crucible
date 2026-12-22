---
name: specs-store
description: "Repository storage adapter and conventions for reading, creating, and updating specs and issues under docs/specs/."
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: ""
  category: documentation
---

# Specs Store

All feature specifications and implementation issues for this repository are stored as Markdown files under `docs/specs/`. This skill defines **where and how** artifacts are persisted, indexed, and updated.

## Directory Layout

```text
docs/specs/
├── _inbox/                         # Raw tickets awaiting feature assignment
│   └── <ticket-slug>.md
└── <feature-slug>/
    ├── spec.md                     # Living specification for the feature
    └── issues/
        ├── 01-<issue-slug>.md      # Ordered, atomic implementation tickets
        ├── 02-<issue-slug>.md
        └── ...
```

## Artifact rules & metadata

1. Feature Directory (<feature-slug>): Lowercase kebab-case representing the domain capability (e.g., user-auth, gpx-export).

2. Spec File (spec.md):

- One per feature directory.
- Must begin with Status: draft | approved | deprecated.
- Describes declarative behavior and decisions; never acts as a task checklist.

3. Issue Files (issues/<NN>-<issue-slug>.md):

- Always one file per ticket—never combine multiple issues into a single file.
- <NN> is a zero-padded two-digit sequence (01, 02, 03...) reflecting execution order.
- Must begin with Status: <triage-label> using the valid labels defined in the `triage` skill (`.cursor/skills/development/triage/references/triage-roles.md`; default on creation: ready-for-agent).
- Top metadata block:

```md
Status: <state-role>
Category: bug | enhancement | chore
Spec: ../spec.md # Omit or set to "none" if living in _inbox/
```

- Valid Status values: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix, done.

4. Comments & History:

- Never overwrite historical discussion. Append review feedback, blocker reasons, or execution notes at the bottom of the relevant file under a ## Comments heading.

## Standard Operations

1. Publish Spec: Create `docs/specs/<feature-slug>/spec.md` (creating directories as needed). If a `spec.md` already exists with Status: approved, update affected sections carefully and log the reason under ## Comments.

2. Publish Issues: Create `docs/specs/<feature-slug>/issues/<NN>-<issue-slug>.md` sequentially starting at 01 (or continuing from the highest existing <NN> if appending to an existing feature).

3. Fetch Ticket / Spec: Read the exact file path provided by the user, or resolve by <feature-slug> and <NN> prefix inside docs/specs/<feature-slug>/issues/.

4. Transition Status: Update the top Status: line in place and append a timestamped/contextual entry under ## Comments.

5. Query by Status: Scan `docs/specs/*/issues/*.md` and `docs/specs/_inbox/*.md` filtering by the top Status: line.
