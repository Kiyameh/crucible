Status: done
Category: enhancement
Spec: ../spec.md

## Objective

In interactive mode, show fetch progress and a short success summary; keep lockfile JSON on stdout only for non-interactive runs.

## Context & Spec Reference

- **Satisfies User Stories:** #14, #15, #18, #19
- **Relevant Decisions:** spinner for template and third-party fetch; interactive summary on the UI stream; non-interactive stdout JSON unchanged; failed third-party warnings stay visible.

## Scope & Target Modules

- `cli/src/cli/run-cli.ts` / `cli.ts`: branch stdout JSON on `interactive` / TTY.
- Thread a progress/log hook from setup/install so interactive mode can spin during `cloneSource` and third-party `fetchSkill`. Prefer a callback on the existing install/fetch path over rewriting git fetch.
- `cli/src/cli/run-cli.test.ts` and install tests: non-interactive still writes JSON; interactive CLI path does not treat stdout JSON as the user-facing success.
- Do not change lockfile fields or copy policy.

## Acceptance Criteria

- [ ] Non-interactive CLI still prints the lockfile JSON on stdout and exit 0 on success.
- [ ] Interactive success does not print that JSON blob on stdout; the person sees a recap (installed count, failed count, lockfile path).
- [ ] Interactive fetch of template or third-party skills shows a spinner (or equivalent in-progress marker) rather than a silent wait.
- [ ] Failed third-party records still appear in the lockfile and are mentioned in the interactive summary.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Clack `spinner` and `log` belong in the adapter/CLI edge, same as ticket 02.
- If install currently has no progress hook, add the smallest callback needed; tests can ignore it.
