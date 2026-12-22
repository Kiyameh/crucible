Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Copy new selected items, skip unselected docs entirely, and run preview → approve → overwrite for skills/rules that already exist on disk.

## Context & Spec Reference

- **Satisfies User Stories:** #16–#27, #31–#32, #36, #43, #45
- **Relevant Decisions:** no placeholder docs; no orphan domain dirs; new copies skip diff; existing skills/rules use preview port; non-empty docs never overwritten; empty selected docs fill; decline/cancel writes nothing; third-party catalog pins; `failed` continues; install never deletes unchecked items; orphans adopted or left unmanaged.

## Scope & Target Modules

- `packages/cli/src/install/install-harness.ts` and tests: selection-aware copy for skills, two routers, optional rules, selected docs.
- Preview port on `WizardUi` (or a sibling port injected like the wizard): plan list, diff, confirm. Clack adapter in `clack-wizard.ts`.
- Directory creation only for dest parents that will receive a file. Unselected context paths must not exist after install on an empty target.
- Wire orphan adopt using inventory from issue 02: TTY choose adopt/leave; adopted items then follow existing vs new rules.
- Do not implement `update`/`remove` commands. Do not delete on uncheck.

## Acceptance Criteria

- [ ] Greenfield install writes only selected skills (plus deps), routers, selected optional rules, and selected docs.
- [ ] Unselected `docs/context/...` files are absent; unused domain dirs are absent.
- [ ] Re-install with an existing skill: decline preview leaves file bytes unchanged.
- [ ] Re-install with an existing skill: accept preview replaces the directory and updates `contentHash`.
- [ ] Existing non-empty selected doc is unchanged.
- [ ] Empty or missing selected doc is written from Harness.
- [ ] Unchecked previously installed skill remains on disk and in the lockfile.
- [ ] Third-party fetch failure adds `failed` and does not abort other items.
- [ ] Cancel/decline of preview: no partial skill replace (keep current staging/backup behavior).

## Implementation & Testing Notes

- Prior art: `copySkillDirectory` staging/backup in `install-harness.ts`; `copyMissingTree` must not be used for selected docs (it copies everything missing).
- Hash helper from issue 02 for `changed` vs `unchanged`.
- Fake preview port in tests: return declined once, accepted once.

## Comments
