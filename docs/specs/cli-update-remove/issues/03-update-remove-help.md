Status: done
Category: chore
Spec: ../spec.md

## Objective

Document `update` and `remove` in `--help`, setup-harness, and README.

## Context & Spec Reference

- **Satisfies User Stories:** #27–#28
- **Relevant Decisions:** flags `--skills`, `--rules`, `--all`, `--yes`, `--target`; menu lists both commands.

## Scope & Target Modules

- `USAGE` in `packages/cli/src/cli/run-cli.ts` (or per-command help).
- `packages/harness/agents/skills/config/setup-harness/SKILL.md` and `.cursor/skills/config/setup-harness/SKILL.md`
- Root `README.md`
- Do not describe `propose` unless that spec is already documented.

## Acceptance Criteria

- [ ] `--help` lists `update` and `remove` with their flags.
- [ ] setup-harness tells non-TTY agents how to update/remove with flags + `--yes`.
- [ ] README shows example commands for both.

## Implementation & Testing Notes

- Help tests in `run-cli.test.ts` if they snapshot usage text.

## Comments

- 2026-12-22: `--help`, setup-harness (both copies), and README document `update`/`remove` and `--all`. `propose` is still undocumented as a command.
