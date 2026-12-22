Status: ready-for-agent
Category: chore
Spec: ../spec.md

## Objective

Point humans and agents at Crucible CLI names: npm package, bin, git `#path:packages/cli`, and local `packages/cli` checkout commands.

## Context & Spec Reference

- **Satisfies User Stories:** #19, #20, #28
- **Relevant Decisions:** setup-harness (shipped + this checkout), README, context docs; historical `docs/specs/` not rewritten; White Room names unchanged.

## Scope & Target Modules

- `packages/harness/agents/skills/config/setup-harness/SKILL.md`
- `.cursor/skills/config/setup-harness/SKILL.md` (installed copy in this repo)
- Root `README.md`
- `docs/context/ecosystem/commands.md`, `repository.md`, `folder-structure.md`, `deployment.md`
- `docs/context/logic/fetching.md` if it names `packages/client`
- `docs/context/dx/code-validation.md` and `ai-harness.md` if they name Client as the installer
- Do not rewrite `docs/specs/split-three-products/**`. Do not change White Room package name.

## Acceptance Criteria

- [ ] setup-harness default command is `npx --yes @kiyameh/crucible-cli`.
- [ ] Git fallback is `#path:packages/cli`.
- [ ] Local run instructions use `packages/cli`.
- [ ] Context docs call the installer Crucible CLI / the CLI package, not Client / `packages/client`.
- [ ] White Room commands in those docs stay `@kiyameh/crucible-white-room`.

## Implementation & Testing Notes

- After editing shipped setup-harness, the checkout copy under `.cursor/skills` must match if this repo’s agents should follow it.
- Keep `--skills` / `--technologies` non-TTY guidance; only names and paths change.

## Comments
