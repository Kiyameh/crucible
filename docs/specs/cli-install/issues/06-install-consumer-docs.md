Status: ready-for-agent
Category: chore
Spec: ../spec.md

## Objective

Document the new `install` contract in setup-harness, README, and CLI `--help`.

## Context & Spec Reference

- **Satisfies User Stories:** #46, plus help discoverability from the identity spec’s help story as updated
- **Relevant Decisions:** no always-on skills; routers always; optional clean rules; per-file docs; preview on existing; non-TTY flags; SHA pin.

## Scope & Target Modules

- `packages/harness/agents/skills/config/setup-harness/SKILL.md`
- `.cursor/skills/config/setup-harness/SKILL.md`
- Root `README.md`
- `packages/cli` `USAGE` in `run-cli.ts` if flags are missing from help
- Context fetching/ai-harness notes if they still describe always-on or missing-only docs
- Do not document `update`/`remove`/`propose` except “not this command”.

## Acceptance Criteria

- [ ] setup-harness tells agents to pass `--skills`/`--technologies`/`--rules`/`--docs` when there is no TTY, plus `--yes` if overwrite is intended.
- [ ] Docs state routers always install and always-on skill categories do not.
- [ ] Docs state unselected context files are absent.
- [ ] `--help` lists the new flags.

## Implementation & Testing Notes

- Keep git fallback and npm command from the identity spec. This ticket only adds install semantics.

## Comments
