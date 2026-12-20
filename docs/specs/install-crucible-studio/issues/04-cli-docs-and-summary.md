Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Wire `--studio` through the CLI, ask in Clack with default no, mention Studio in the TTY summary, and document the flag.

## Context & Spec Reference

- **Satisfies User Stories:** #2, #10, #11, #15–#17, #20, #24
- **Relevant Decisions:** Clack is the adapter; default no; `--yes` is not Studio; interactive summary mentions installed vs omitted; stdout JSON unchanged; update README, setup-harness, and context that currently deny a dashboard.

## Scope & Target Modules

- `cli/src/cli/run-cli.ts`, `run-cli.test.ts` — pass `installStudio`, summary text
- `cli/src/cli/clack-wizard.ts` — `confirmStudio` with `initialValue: false`
- Consumer `README.md`, `template/agents/skills/config/setup-harness/SKILL.md`, and the checkout copy under `.cursor/skills/config/setup-harness/` if that tree is the installed harness for this repo
- `docs/context/ecosystem/tech-stack.md`, `folder-structure.md`, `commands.md` as needed
- Do not add inventory, HTTP, or UI.

## Acceptance Criteria

- [ ] `runCli` with `--studio` passes `installStudio: true` into setup.
- [ ] `runCli` with `--yes` does not pass `installStudio` unless `--studio` is also present.
- [ ] Interactive summary mentions Studio installed or omitted.
- [ ] Non-interactive stdout is still lockfile JSON with no Studio field.
- [ ] `--help`, README, and setup-harness mention `--studio` and that `--yes` does not install Studio.
- [ ] tech-stack no longer claims there is no dashboard installer once this copy exists; it must not claim a running UI.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- `formatInteractiveSummary` should take whether Studio was installed (from setup result, not lockfile).
- Keep English USAGE. README may stay Spanish and still name the flag.

## Comments

- 2026-12-20: Implemented. CLI wiring, Clack default no, TTY summary, README/setup-harness/context.
