Status: ready-for-agent
Category: chore
Spec: ../spec.md

## Objective

Move the installer package from `packages/client` to `packages/cli` and point the workspace root at that folder without changing install behavior.

## Context & Spec Reference

- **Satisfies User Stories:** #15, #16, #23, #24, #29
- **Relevant Decisions:** workspace lists CLI, Harness, White Room; root stays private with no product bin; root scripts prefix the CLI package; White Room unchanged.

## Scope & Target Modules

- Move `packages/client` → `packages/cli` (source, tests, catalog, `package.json`).
- Update root `package.json` `workspaces`, `prepare`, `test`, and `typecheck`.
- Update any remaining imports, catalog URL in `packages/cli/src/catalog/load-catalog.ts`, and `npx-entry.test.ts` workspace path assertions.
- Do not change npm `name` or `bin` yet (next ticket). Do not change `installHarness` policy. Do not rewrite consumer README in this ticket if tests do not require it—prefer keeping the tree green with code/workspace fixes only.

## Acceptance Criteria

- [ ] `packages/cli` exists and `packages/client` does not.
- [ ] Root workspaces include `packages/cli` and do not include `packages/client`.
- [ ] Root `npm test` and `npm run typecheck` run the CLI package and White Room.
- [ ] CLI unit tests pass from `packages/cli`.
- [ ] White Room package and harness layout are untouched except workspace references to the old folder.

## Implementation & Testing Notes

- Prior art: `docs/specs/split-three-products/issues/01-monorepo-packages.md` and `packages/cli/src/cli/npx-entry.test.ts` (path after move).
- Catalog fallback URL currently encodes `packages/client/catalog/`; update it here if tests fetch that constant, otherwise the metadata ticket can own the public string—do it here so no broken URL remains.
- `git mv` if possible so history follows the package.

## Comments
