Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Offer Studio through the wizard port in interactive setup, and honor `--studio` / decline / cancel without writing on abort.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#3, #6, #9–#12, #22
- **Relevant Decisions:** ask after accepted (or skipped) skill recap; default no lives in the Clack adapter (next ticket); `--yes` does not skip this prompt unless `--studio`; cancel aborts before install; false continues harness without Studio.

## Scope & Target Modules

- `cli/src/cli/wizard-ui.ts` — add `confirmStudio`
- `cli/src/cli/run-setup.ts` and `run-setup.test.ts`
- Thread `installStudio` from setup into `installHarness`
- Update wizard stubs in tests that implement `WizardUi`
- Do not implement Clack or README/docs in this ticket.

## Acceptance Criteria

- [ ] Interactive setup calls `confirmStudio` after a successful skill recap (or after menus when skipConfirm).
- [ ] `confirmStudio` false installs harness and does not copy Studio.
- [ ] `confirmStudio` cancel throws `SetupCancelled` with reason cancel and writes nothing.
- [ ] Input `installStudio: true` skips `confirmStudio` and copies Studio.
- [ ] Non-interactive setup never calls `confirmStudio`; copies only when `installStudio` is true.
- [ ] Declined skill recap never calls `confirmStudio`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Follow `run-setup.test.ts` temp dirs and fake wizard.
- Source fixtures that set `installStudio: true` must include `.crucible/` or the install will throw (issue 02).

## Comments

- 2026-12-20: Implemented. `confirmStudio` after recap; cancel aborts; `--studio` skips the prompt.
