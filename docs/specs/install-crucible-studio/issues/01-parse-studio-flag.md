Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Parse boolean `--studio` and document it in CLI usage without installing anything yet.

## Context & Spec Reference

- **Satisfies User Stories:** #14, #15
- **Relevant Decisions:** `--studio` is boolean like `--yes`; it is not a skill selection flag and does not switch interactive mode.

## Scope & Target Modules

- `cli/src/cli/parse-args.ts` and `parse-args.test.ts`
- `USAGE` in `cli/src/cli/run-cli.ts` and the `--help` assertion in `run-cli.test.ts`
- Do not copy files or change `installHarness` in this ticket.

## Acceptance Criteria

- [ ] `parseArgs(["--studio"])` sets a true studio flag; default is false.
- [ ] `--studio` alone still leaves `interactive: true` (it is not a selection flag).
- [ ] `--studio --skills conceptualize` is non-interactive and studio true.
- [ ] `--help` text includes `--studio`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Follow the `--yes` flag pattern (`flags.studio !== undefined`).
- Extend `ParsedCliArgs`; callers that do not read the new field yet should still typecheck.

## Comments

- 2026-12-20: Implemented. `--studio` parsed like `--yes`; USAGE lists it.
