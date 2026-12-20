Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Join `crucible-lock.json` onto disk skills and expose `failed`, without inventing origin when the lockfile is absent.

## Context & Spec Reference

- **Satisfies User Stories:** #9–#13
- **Relevant Decisions:** join by skill name; missing lockfile → no origin/pin/dest and `failed: []`; invalid lockfile throws.

## Scope & Target Modules

- Extend `cli/src/inventory/read-inventory.ts` and tests.
- Reuse lockfile field names (`origin`, `pin`, `dest`, `failed`) from the install lockfile shape.
- Do not change `installHarness` or lockfile writers.

## Acceptance Criteria

- [ ] No lockfile: skills have no origin/pin/dest; `failed` is `[]`.
- [ ] Lockfile `installed` entry matching a disk skill name fills origin, pin, dest.
- [ ] Disk skill not listed in the lockfile still appears without those fields.
- [ ] `failed` entries from the lockfile are returned.
- [ ] Invalid JSON or missing `installed`/`failed` arrays throws.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Fixture a third-party-shaped lockfile row even if the dest path is fake; join is by name.
- Keep skills that exist only on disk.

## Comments

- 2026-12-20: Lockfile join by name; invalid JSON throws.
