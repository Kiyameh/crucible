---
name: validate-harness
description: Validate harness format for skills, docs, and rules. Use when checking a project harness, auditing skill metadata, or verifying docs and rules structure.
metadata:
  version: "1.1.0"
  updated: "2026-12-20"
  dependencies: ""
  category: config
---

# Validate Harness

Check that the current project harness matches the crucible format. Read `crucible-lock.json` and validate each `installed[].dest` for this `agentTarget` (missing field means cursor). Skip skills whose `metadata.category` / catalog phase is `stack`. A missing lockfile is an error.

Run from this skill folder:

```bash
python3 scripts/validate_harness.py --target <project-root>
```

Use the workspace root unless the user names another path.

## 1. Skills

For every non-stack skill, the script checks:

- `name` is present, lowercase kebab-case, unique, and equal to the skill folder name
- `description` is present, one paragraph, at least three words, and at most 320 characters
- `metadata.version` is quoted semver, `metadata.updated` is `YYYY-MM-DD`, `metadata.dependencies` is present, and `metadata.category` is present
- every declared dependency exists as an installed skill

The script does not decide whether a skill mention is a real dependency.

Done when the script findings are collected.

## 2. Dependency review

Read every non-stack `SKILL.md` and its markdown references. Compare the skills it actually needs with `metadata.dependencies`.

A real dependency is a skill this skill must invoke, follow, or load to complete its own job.

A literal mention is not a dependency. Treat these as mentions:

- an example, aside, or parenthetical
- a later optional stage, or a step marked "if available"
- a routing note that sends work elsewhere
- a note that another skill may invoke this one
- a question about whether some other skill ran

Flag a skill when a real dependency is missing from `metadata.dependencies`. Do not flag a mention that the skill does not need in order to run.

Done when every non-stack skill has been reviewed and missing real dependencies are listed.

## 3. Docs

`docs/` must exist. `docs/context/` must match the canonical context tree, with no extra files or folders. Context files must not use frontmatter.

If present:

- `docs/GLOSSARY.md` must not use frontmatter
- `docs/adr/` files must be named `0001-decision-slug.md`
- `docs/specs/` must follow the specs layout: feature folders, `spec.md`, and `issues/01-issue-slug.md`

Done when the docs findings are collected.

## 4. Rules

Each lockfile rule dest must exist. Do not require a `.cursor/rules` tree when `agentTarget` is `claude` or `other`. Optional rules that are not installed are not required. Extra rule files and edits inside those files are allowed.

Done when the rules findings are collected.

## 5. Report

Return one verdict for the script findings and the dependency review. If anything failed, list every finding with area, path, and message. Do not fix files unless the user asks.

Done when the user has the validation report.
