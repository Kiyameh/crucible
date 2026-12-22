Status: done
Category: chore
Spec: ../spec.md

## Objective

Point consumer and in-repo docs at the two npm CLIs and the three-package layout, and drop `--studio` from the harness setup path.

## Context & Spec Reference

- **Satisfies User Stories:** #38, #39, #40
- **Relevant Decisions:** public commands are the two `npx @kiyameh/…` lines; git `#path:packages/…` is fallback; setup-harness no longer mentions `--studio`; dashboard README says White Room copies `.crucible/`; context docs stop describing a single git installer plus `template/`.

## Scope & Target Modules

- Harness skill: `packages/harness/agents/skills/config/setup-harness/SKILL.md` (and any scripts/README it references).
- Installed copy used while developing this repo: `.cursor/skills/config/setup-harness/SKILL.md` only if this checkout’s installed harness is expected to match; prefer editing the Harness package as source of truth.
- `README.md` (repo root).
- White Room shipped README inside the dashboard tree.
- Context: `docs/context/ecosystem/commands.md`, `folder-structure.md`, `repository.md`, `deployment.md`, `tech-stack.md`, `docs/context/dx/ai-harness.md`.
- Do not rewrite `docs/specs/install-crucible-studio/` (historical). Optionally add a one-line note there under Comments that Client Studio copy is superseded by this spec; do not change its Status unless you are sure it should be `deprecated`.

## Acceptance Criteria

- [ ] setup-harness documents `npx --yes @kiyameh/crucible` as the default Client command and omits `--studio`.
- [ ] setup-harness tells non-TTY agents to pass `--skills` and/or `--technologies` as today, and to install the dashboard with `npx --yes @kiyameh/crucible-white-room` when the person asked for White Room.
- [ ] Local checkout commands point at `packages/client` / `packages/white-room`, not `cli/`.
- [ ] Root README matches those commands and the three packages.
- [ ] Dashboard README says this folder is installed by White Room and replaced on reinstall; it does not mention `--studio`.
- [ ] Context docs state: Client fetches Harness by pin; White Room is a separate CLI; do not add an `app/` package; npm is how CLIs ship; Harness is not published.
- [ ] No remaining instruction in those files to run `npx github:Kiyameh/crucible#path:cli`.

## Implementation & Testing Notes

- Prior art: current `template/agents/skills/config/setup-harness/SKILL.md` structure (target → run CLI → report). Keep that shape; swap commands and Studio policy.
- setup-harness may still require Node 20+ and git (Client fetch).
- Do not implement npm publish in this ticket.

## Comments

- 2026-12-22: Implemented. Consumer README, setup-harness, dashboard README, and context docs point at the two npm CLIs.
