Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Add `crucible-cli update` that refreshes managed skills and rules through the install preview port using this CLI’s Harness SHA and catalog pins.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#17, #27–#33
- **Relevant Decisions:** preselect hash mismatches; docs excluded; routers included; `--all` = diffs only; `--yes` TTY errors; orphans untouched; missing lockfile errors; reuse preview/inventory; third-party `failed` continues.

## Scope & Target Modules

- `packages/cli/src/cli/parse-args.ts`, `run-cli.ts`, `USAGE`: accept `update`.
- New command module under `packages/cli/src/cli/` (e.g. `run-update.ts`) that loads lockfile, builds remote hashes from source root, calls the preview port, applies via shared apply used by install.
- TTY command menu: add `update`.
- Do not implement `remove`. Do not update docs. Do not overwrite orphans.

## Acceptance Criteria

- [ ] `update` with a lockfile of one changed skill, TTY preview accepted, replaces that skill and updates `contentHash`.
- [ ] Unchanged skills are not preselected and are not written if left unchecked.
- [ ] Docs on disk are never modified.
- [ ] Routers with diffs are in the preselected set.
- [ ] Decline/cancel writes nothing.
- [ ] Non-TTY without `--yes` writes nothing.
- [ ] `--yes` + TTY errors.
- [ ] `--all` non-TTY applies every skill/rule with a mismatch, not unchanged items.
- [ ] Missing lockfile exits with an error (no fetch-apply of the whole harness).
- [ ] TTY success is a short summary; non-TTY prints lockfile JSON.

## Implementation & Testing Notes

- Depends on cli-install apply/preview/lockfile. Reuse those functions; do not copy overwrite policy.
- Prior art: `run-cli.ts` dispatch; fake wizard in `run-setup.test.ts`.
- Fake source root via `--source` in tests.

## Comments

- 2026-12-22: Implemented `update` via `run-update` + `updateHarness`. Reuses install collect/write/preview; classifies lockfile `contentHash` vs this CLI's remote tree. Docs untouched; routers included.
