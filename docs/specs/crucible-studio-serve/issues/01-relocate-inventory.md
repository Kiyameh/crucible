Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Ship the inventory reader as dependency-free ESM inside the Studio tree and keep the existing inventory tests green against that copy.

## Context & Spec Reference

- **Satisfies User Stories:** #19, #21
- **Relevant Decisions:** one reader in `.crucible/`; remove the CLI TypeScript inventory module; tests import the shipped ESM.

## Scope & Target Modules

- Move `cli/src/inventory/*` into `template/.crucible/` as ESM (`read-inventory.mjs`).
- Point `cli/src/inventory/read-inventory.test.ts` (or a relocated test file still run by `npm --prefix cli test`) at that module.
- Do not add HTTP in this ticket.
- Do not change installer copy policy.

## Acceptance Criteria

- [ ] `readInventory` is importable from the shipped Studio tree with Node 20 (no extra deps, no `cli/dist`).
- [ ] Existing inventory fixtures still pass (skills, lockfile, rules, docs).
- [ ] `cli/src/inventory/` production TypeScript is gone (no duplicate reader).
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Strip types; keep behavior. `tsx --test` can import `.mjs`.

## Comments

- 2026-12-20: Reader lives at `template/.crucible/read-inventory.mjs`.
