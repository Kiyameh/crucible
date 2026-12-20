---
name: setup-harness
description: Bootstrap a project harness from the crucible remote. Use when starting a project, installing crucible skills, or running the harness setup wizard.
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: ""
---

# Setup Harness

Install crucible into the current project: always-on files first, then a phase wizard, then a single install that includes skill dependencies.

Remote: `https://github.com/Kiyameh/crucible.git`

Run every command from this skill folder. Prefer `--source` only when a local crucible checkout is already available; otherwise omit it so the script clones the remote.

```bash
python3 scripts/setup_harness.py catalog
python3 scripts/setup_harness.py resolve --skills conceptualize,implement --technologies react,css
python3 scripts/setup_harness.py install --target <project-root> --skills conceptualize,implement --technologies react,css
```

## 1. Target

Use the workspace root as the target project unless the user names another path.

Done when the target project root is known.

## 2. Catalog

Run `catalog` and read the JSON. Do not invent skills, phases, or technologies that are absent from that catalog.

Always-on, installed with no questions:

- every skill in `config`, `tools`, `documentation`, and `core`
- `.cursor/rules/` as in the remote
- `docs/` as in the remote

Wizard phases, in this order:

1. Concept
2. Design
3. Development
4. Stack — ask by technology folder, never by individual stack skill
5. Content
6. Validation
7. Distribution

Done when the catalog JSON is loaded.

## 3. Wizard

Ask one phase at a time. Wait for the answer before opening the next phase.

For Concept, Design, Development, Content, Validation, and Distribution: list each available skill with `name` and `description`. Allow none, some, or all.

For Stack: list technology names only. Selecting a technology installs every skill under that technology.

If a phase has no skills, say so and continue.

Done when every phase has an explicit selection, including empty selections.

## 4. Resolve

Run `resolve` with the selected skill names and stack technologies. Show the full list, marking always-on skills, selected skills, and skills pulled only by `metadata.dependencies`.

Ask for confirmation before installing.

Done when the user confirms the resolved list.

## 5. Install

Run `install` with the same `--skills`, `--technologies`, and `--target`.

Install copies each resolved skill directory from the remote. Existing skill directories are replaced. Existing rule and docs files stay untouched; missing rule and docs files are copied.

Do not copy `.cursor/agents/`.

Done when the install JSON reports the installed skills.

## 6. Report

Summarize installed always-on skills, selected skills, dependency skills, copied rules, copied docs, and any skipped existing rule or docs files.

Done when the user has that summary.
