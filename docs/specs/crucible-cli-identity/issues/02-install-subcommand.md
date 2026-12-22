Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Parse `install` as a subcommand, treat selection flags without a subcommand as `install`, and add a TTY command menu that only offers `install`.

## Context & Spec Reference

- **Satisfies User Stories:** #4–#12, #21, #22, #26, #27, #30
- **Relevant Decisions:** optional first positional command; `--skills`/`--technologies` imply `install`; unknown commands error; `update`/`remove`/`propose` not supported; disk policy unchanged; cancel on menu exits 0 with no writes.

## Scope & Target Modules

- Extend `packages/cli/src/cli/parse-args.ts` and `parse-args.test.ts` with a `command` field (`install` | undefined) and unknown-command errors.
- Dispatch in `packages/cli/src/cli/run-cli.ts` / `run-cli.test.ts` / `USAGE`.
- TTY, no command, no selection flags: wizard-port method or a small menu helper that only returns `install` or cancel. Reuse `WizardUi` if a single select fits; otherwise add one method on the port. Wire Clack in `clack-wizard.ts`.
- `cli.ts` stays the bin entry. Do not change `installHarness`. Do not list future commands in `USAGE`.

## Acceptance Criteria

- [ ] `crucible-cli install` runs the current setup pipeline.
- [ ] `--skills` and/or `--technologies` without a subcommand run `install`.
- [ ] No args + TTY shows a menu whose only command is `install` and then runs it.
- [ ] Menu cancel writes no lockfile and does not call copy.
- [ ] No args + non-TTY without selection flags errors.
- [ ] Unknown command (including `update`) errors with usage.
- [ ] `--help` mentions `install` and the no-arg menu, not `update`/`remove`/`propose`.
- [ ] Existing install tests still pass (lockfile skill ticket, always-on, overwrite policy).

## Implementation & Testing Notes

- Prior art: `parse-args.test.ts`, `run-cli.test.ts`, `run-setup.test.ts` with fake `WizardUi`.
- Keep `--yes`, `--target`, `--source`, `--catalog` on the install path exactly as today.

## Comments
