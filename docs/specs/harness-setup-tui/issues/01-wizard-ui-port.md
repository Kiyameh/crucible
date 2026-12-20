Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Replace the comma-separated string prompt in harness setup with an injected wizard port that selects skills per phase, technologies for Stack, and confirms before install.

## Context & Spec Reference

- **Satisfies User Stories:** #3–#8, #10, #12, #16–#17, #20–#22
- **Relevant Decisions:** phase model unchanged; always-on not in menus; empty phases skipped; setup must not import Clack; cancel or declined confirm writes nothing.

## Scope & Target Modules

- Change `cli/src/cli/run-setup.ts` so interactive setup calls a wizard port instead of `prompt(message: string)`.
- Update `RunSetupInput` and callers in `cli/src/cli/run-cli.ts` / `cli.ts` with a stub or thin adapter so the tree still typechecks (full Clack is the next ticket).
- Rewrite `cli/src/cli/run-setup.test.ts` against the port. Drop assertions that look for "Comma-separated" copy.
- Do not add `@clack/prompts` in this ticket. Do not change `installHarness` overwrite rules or lockfile shape.

## Acceptance Criteria

- [ ] Interactive setup prompts once per non-empty optional phase and never for always-on categories.
- [ ] Stack selection is technology ids; other phases are skill names.
- [ ] An empty selection for a phase is a skip, not an error.
- [ ] Declined confirm or a cancelled wizard does not write `crucible-lock.json` or skill dirs.
- [ ] `--skills` / `--technologies` (non-interactive) never call the wizard port.
- [ ] Interactive + `isTty: false` still throws and mentions those flags.
- [ ] Existing install behavior for selected skills (including transitive deps) still holds.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Keep `buildWizardModel` as the source of phase screens.
- Confirm recap can be a structured value (skills, technologies); the adapter formats it later.
- Follow the current `run-setup.test.ts` temp-directory style.
