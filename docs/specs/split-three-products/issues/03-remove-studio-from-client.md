Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Remove dashboard install from the Client: no `--studio`, no wizard question, no writes to `.crucible/`.

## Context & Spec Reference

- **Satisfies User Stories:** #1, #9, #10, #11, #12, #13, #14, #15, #41, #44, #48
- **Relevant Decisions:** Client never parses `--studio`; TTY setup does not ask for Studio; Client does not create, replace, or delete `.crucible/`; lockfile stays a skill ticket; harness overwrite policy unchanged; `--help` omits `--studio`.

## Scope & Target Modules

- `packages/client/src/cli/parse-args.ts`, `parse-args.test.ts`
- `packages/client/src/cli/run-cli.ts`, `run-cli.test.ts`
- `packages/client/src/cli/run-setup.ts`, `run-setup.test.ts`
- `packages/client/src/cli/wizard-ui.ts`, `clack-wizard.ts`
- `packages/client/src/install/install-harness.ts`, `install-harness.test.ts`, `install/types.ts`
- Do not add White Room CLI here. Do not rewrite consumer README / setup-harness (next docs ticket). Do not change serve or inventory.

## Acceptance Criteria

- [ ] `parseArgs` has no `studio` field; `--studio` is ignored or treated like an unknown flag without enabling dashboard copy.
- [ ] `--help` text does not mention `--studio` or `.crucible/`.
- [ ] Interactive setup has no Studio confirm; cancel paths and skill recap stay as they are for harness-only install.
- [ ] `installHarness` has no `installStudio`; tests that copied `.crucible/` are removed or rewritten to assert the folder is untouched.
- [ ] A harness install into a temp dir with an existing `.crucible/` leaves that folder unchanged.
- [ ] A harness install into a temp dir without `.crucible/` does not create it.
- [ ] Non-interactive stdout is still lockfile JSON with no Studio field.
- [ ] Client tests pass without a TTY.

## Implementation & Testing Notes

- Prior art: `run-setup.test.ts` Studio prompt counts; `install-harness.test.ts` copy/replace/skip Studio cases; `run-cli.test.ts` `--studio` forwarding.
- Prefer deleting Studio branches over leaving dead `installStudio` options.
- Wizard port should lose the Studio confirm method if nothing else calls it.

## Comments

- 2026-12-22: Implemented. Client no longer parses `--studio` or writes `.crucible/`.
