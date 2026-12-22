Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Expose `crucible-cli propose` as a wizard/flag command that confirms the snapshot then runs the `gh` runner.

## Context & Spec Reference

- **Satisfies User Stories:** #3–#4, #15–#19, #23
- **Relevant Decisions:** TTY list with `modified`; allow unmodified if marked; recap then confirm; cancel no PR; `--skills`/`--rules` + `--yes` non-TTY; `--yes` TTY errors; empty own inventory errors; help and command menu include `propose`.

## Scope & Target Modules

- `parse-args.ts`, `run-cli.ts`, `USAGE`, Clack wizard port, command menu.
- `run-propose.ts` wiring mapper + runner from issues 01–02.
- setup-harness / README mention of `propose`.
- Do not change install apply.

## Acceptance Criteria

- [ ] TTY propose with one modified skill, confirmed, calls the runner once.
- [ ] TTY cancel does not call `gh`.
- [ ] Non-TTY `--skills conceptualize --yes` calls the runner.
- [ ] Non-TTY without `--yes` does not call the runner.
- [ ] `--yes` + TTY errors.
- [ ] No own/inspired managed items errors before `gh`.
- [ ] `--help` and no-arg menu include `propose`.
- [ ] Interactive success prints the PR URL; non-TTY prints it on stdout.

## Implementation & Testing Notes

- Inject mapper + runner in tests (do not require real gh).
- Unknown names warn and skip, same as update/remove.

## Comments

- 2026-12-22: `crucible-cli propose` wired through parse-args, command menu, USAGE, setup-harness, README. TTY uses `selectPropose`/`confirmPropose`. Non-TTY `--skills`/`--rules` + `--yes`. Runner injected as `runPropose` / `openPullRequest`.
