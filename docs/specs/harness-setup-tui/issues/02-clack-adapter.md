Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Wire `@clack/prompts` at the CLI process edge so a real TTY gets intro, filterable Stack, multiselect phases, confirm, and cancel.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#2, #7, #9, #11, #13, #23
- **Relevant Decisions:** Clack is the production adapter; `--yes` skips confirm only; cancel exits 0 with no install; skill descriptions are option hints.

## Scope & Target Modules

- Add `@clack/prompts` as a runtime dependency of the CLI package (and the repo-root package if that is what `npx` installs).
- Implement the wizard port in `cli/src/cli.ts` (or a sibling adapter module). `run-setup.ts` stays library-free of Clack.
- Extend `parse-args` with `--yes`. Update USAGE.
- Skill phases: Clack `multiselect`, `required: false`, label + hint from the catalog.
- Stack: filterable multiselect of technology ids (Clack if it has a search/filter control; otherwise a small local control in the adapter, not in setup).
- Handle `isCancel`. Do not change non-interactive JSON stdout in this ticket.

## Acceptance Criteria

- [ ] `npx` / `node dist/cli.js` with a TTY and no selection flags shows Clack menus, not a csv prompt.
- [ ] `--help` mentions interactive menus and `--yes`.
- [ ] `--yes` with selection flags does not prompt confirm.
- [ ] `--yes` without selection flags in a TTY still runs the menus (it does not skip skill choice).
- [ ] Cancel leaves the target directory without a new lockfile.
- [ ] Setup unit tests still use the fake port and do not load Clack.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Match the feel of `npx skills add` (intro, multiselect, confirm), not Inquirer or `prompts`.
- If Clack's built-in multiselect cannot filter, keep the extra UI in the adapter so setup tests stay fake-port-only.
- Do not print the full lockfile JSON in this ticket unless it is still the existing non-interactive path.
