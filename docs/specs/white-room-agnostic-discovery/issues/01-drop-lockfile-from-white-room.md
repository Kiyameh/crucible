Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Stop White Room from reading `crucible-lock.json` in inventory, install, Settings, and serve.

## Context & Spec Reference

- **Satisfies User Stories:** #46, #47, #48
- **Relevant Decisions:** no origin/pin/dest/`failed`; invalid lockfile is irrelevant; install and Settings ignore `agentTarget`; `--agent` and config still resolve profile.

## Scope & Target Modules

- `packages/white-room/tree/read-inventory.mjs` — drop lockfile read and join.
- `packages/white-room/src/inventory/read-inventory.test.ts`
- `packages/white-room/src/config.ts` and `packages/white-room/tree/config.mjs` — stop using lockfile for profile match; callers may delete `assertProfileMatchesLockfile` / `readResolvableLockfileAgent` if unused.
- `packages/white-room/src/install-white-room.ts` and `packages/white-room/src/install-white-room.test.ts`
- `packages/white-room/tree/serve.mjs` and `packages/white-room/src/studio/serve.test.ts` — Settings save must not 409 on lockfile mismatch.
- `packages/white-room/src/config.test.ts`
- Do not change skill/rule/doc walk algorithms in this ticket beyond removing lockfile join (`failed` omitted from the returned object).
- Do not change map/rules/docs HTML.

## Acceptance Criteria

- [ ] `readInventory` succeeds when the lockfile is missing, invalid JSON, or has `agentTarget` different from the overlay profile.
- [ ] Skill objects have no `origin`, `pin`, or `dest` even when a valid lockfile lists them.
- [ ] The inventory object has no `failed` field.
- [ ] Install with `--agent` (or a wizard choice) that disagrees with `lockfile.agentTarget` still copies and writes config.
- [ ] Settings PUT/PATCH that changes profile is not rejected because of the lockfile.
- [ ] White Room still does not write `crucible-lock.json`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Flip existing tests that expect lockfile join, throw on invalid lockfile, install abort, and Settings 409.
- Add an explicit “invalid lockfile still inventories” case.
- Prior art: `read-inventory.test.ts` lockfile tests; `install-white-room.test.ts`; `serve.test.ts` mismatch cases.
