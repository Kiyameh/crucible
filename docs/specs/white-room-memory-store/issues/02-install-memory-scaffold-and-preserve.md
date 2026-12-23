Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Create empty memory envelopes on install and restore `.crucible/memory/` across tree replace.

## Context & Spec Reference

- **Satisfies User Stories:** #10, #11
- **Relevant Decisions:** copy `memory/` aside before `rmSync`; restore after `cpSync`; write empty `skills.json` / `rules.json` if missing; keep existing cancel contract.

## Scope & Target Modules

- `packages/white-room/src/install-white-room.ts` and/or `run-cli.ts`
- `packages/white-room/src/install-white-room.test.ts`
- Depends on envelope shape from issue 01 (empty `{ version: 1, records: {} }`).
- Do not add HTTP or dashboard code.

## Acceptance Criteria

- [ ] First successful install writes `.crucible/memory/skills.json` and `rules.json` with empty `records`.
- [ ] Second install without `--agent` keeps previously minted records in those files.
- [ ] Reinstall still replaces other leftover files under `.crucible/` (same as today) while keeping `memory/` and rewriting `config.json`.
- [ ] Wizard cancel leaves no `.crucible/` when the folder was absent.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Mirror the `config.json` read-then-write preserve, but for a directory.
- Prior art: `install-white-room.test.ts` preserve cases.

## Comments

- 2026-12-24: `installWhiteRoom` copies `.crucible/memory/` aside, restores after tree replace, and writes empty envelopes when missing. Wizard cancel still skips install.
