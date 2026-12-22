Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Add `crucible-cli remove` that deletes selected managed skills and optional rules, never the context routers, and never docs.

## Context & Spec Reference

- **Satisfies User Stories:** #18–#26, #29, #32–#33
- **Relevant Decisions:** nothing preselected; `--all` excludes routers; flags naming routers warn and skip; confirm then delete dest + lockfile record; cancel deletes nothing; `--yes` TTY errors.

## Scope & Target Modules

- Parse/dispatch `remove` in `parse-args.ts`, `run-cli.ts`, `USAGE`, command menu.
- `run-remove.ts` (or equivalent) + tests.
- Delete skill directories with the same path-escape rules as install. Delete rule files by dest.
- Do not call preview diffs (recap of paths is enough). Do not touch docs.

## Acceptance Criteria

- [ ] TTY remove of one optional skill deletes its directory and lockfile row after confirm.
- [ ] Cancel leaves disk and lockfile unchanged.
- [ ] `--all` does not delete `project-context` or `style-context` files.
- [ ] `--rules project-context` warns and leaves the router in place.
- [ ] Docs files remain.
- [ ] Non-TTY without `--yes` deletes nothing.
- [ ] `--yes` + TTY errors.
- [ ] Missing lockfile errors.
- [ ] Non-TTY success prints lockfile JSON.

## Implementation & Testing Notes

- Seed temp project with lockfile + files from install tests’ fixtures.
- Unknown `--skills` names: warn and skip (story #29).

## Comments

- 2026-12-22: Implemented `remove` via `run-remove`. Routers omitted from `--all` and skipped with a warning when named. Docs never deleted.
