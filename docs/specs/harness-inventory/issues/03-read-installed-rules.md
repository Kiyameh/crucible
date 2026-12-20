Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Inventory `.cursor/rules` files with alwaysApply, globs, headings, and full body.

## Context & Spec Reference

- **Satisfies User Stories:** #14–#16, #23
- **Relevant Decisions:** `.mdc` and `.md`; three states from alwaysApply vs globs vs neither; headings are ATX; body is the full file.

## Scope & Target Modules

- Extend inventory types, `read-inventory.ts`, and tests.
- Do not parse or rewrite rule files on disk.

## Acceptance Criteria

- [ ] `alwaysApply: true` is reported as always-on.
- [ ] Globs without alwaysApply are reported as glob-scoped with those globs.
- [ ] A file with neither is unscoped; alwaysApply is false; globs empty.
- [ ] Headings match ATX headings in the file; body equals file contents.
- [ ] Missing rules dir yields `rules: []`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- One fixture file per mode. Filename is the basename.

## Comments

- 2026-12-20: Rules with always/glob/unscoped scopes.
