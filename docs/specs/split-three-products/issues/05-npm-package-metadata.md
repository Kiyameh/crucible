Status: done
Category: chore
Spec: ../spec.md

## Objective

Make Client and White Room package metadata valid for public npm so the documented short npx commands can be published without a further packaging change.

## Context & Spec Reference

- **Satisfies User Stories:** #3, #4, #5, #6, #37, #46
- **Relevant Decisions:** `@kiyameh/crucible` + bin `crucible`; `@kiyameh/crucible-white-room` + bin `crucible-white-room`; root unpublished; git fallback is `#path:packages/client` and `#path:packages/white-room`; Harness unpublished; `publishConfig` public for the two CLIs.

## Scope & Target Modules

- `packages/client/package.json`, `packages/white-room/package.json`, `packages/harness/package.json`, root `package.json`.
- Manifest tests in the Client package (npx-entry or a new workspace manifest test) and a White Room equivalent.
- `files` on Client: compiled CLI only. `files` on White Room: compiled CLI plus the dashboard tree the copy step needs. Harness: private, `"private": true`.
- Do not run `npm publish`. Do not change install logic. README/skill copy is the next ticket, but `--help` already has to be accurate from tickets 03–04.

## Acceptance Criteria

- [ ] Client `name` is `@kiyameh/crucible` and `bin.crucible` points at the built entry.
- [ ] White Room `name` is `@kiyameh/crucible-white-room` and `bin.crucible-white-room` points at the built entry.
- [ ] Both CLIs set public `publishConfig.access` (or equivalent) so a scoped publish is public.
- [ ] Harness and repo root have `"private": true` and no publishable product bin.
- [ ] Client `files` exclude Harness and White Room trees.
- [ ] White Room `files` include the dashboard tree used at copy time.
- [ ] Tests fail if root `bin` returns or if Client `files` regain harness paths.
- [ ] No test or script documents `#path:cli` as the Client entry.

## Implementation & Testing Notes

- Prior art: `npx-entry.test.ts` at repo root. Extend or replace so workspace contracts are asserted from fixtures, not by publishing.
- Actual npm login and first publish are human and out of this ticket.
- Git fallback paths are documentation in ticket 06; this ticket only removes the old root/`#path:cli` packaging.

## Comments

- 2026-12-22: Implemented. Public names/bins set; no npm publish.
