Status: done
Category: chore
Spec: ../spec.md

## Objective

Place Client, Harness, and White Room in a three-package workspace without changing install behavior yet, except that paths and manifests match the new layout.

## Context & Spec Reference

- **Satisfies User Stories:** #35, #36
- **Relevant Decisions:** one private workspace root; three packages; Harness unpublished and without a bin; dashboard tree lives in the White Room package; Client tests still run from the Client package.

## Scope & Target Modules

- Create `packages/client` from `cli/` (source, tests, catalog tooling, `package.json`).
- Create `packages/harness` from `template/agents` and `template/docs` (not `template/.crucible`).
- Create `packages/white-room` holding the current `template/.crucible` dashboard tree plus a package manifest (no CLI required in this ticket).
- Replace the repo root `package.json` with a private workspace root: workspaces for the three packages, no product `bin`, no `files` that ship `template/` or `cli/dist`.
- Update `cli/src/cli/npx-entry.test.ts` (after the move), `template-layout.ts` consumers, test path fixtures, root `prepare`/`test` scripts, and any import that assumed `cli/` or `template/` at the old locations.
- Keep Client `--studio` and Studio copy working by reading the White Room package tree (relative workspace path is enough). Do not add a White Room CLI here.
- Do not change public npm names beyond putting them on the package manifests if needed for the workspace to install. Do not remove `--studio`. Do not change git fetch of `template/` yet if fetch still works via a temporary alias; prefer pointing local `--source` / sibling resolve at `packages/harness` so Client tests stay offline.

## Acceptance Criteria

- [ ] `packages/client`, `packages/harness`, and `packages/white-room` exist and the old `cli/` and `template/` trees are gone.
- [ ] Root `package.json` is private, lists workspaces, and has no `crucible` bin.
- [ ] Harness package has no `bin` and is private.
- [ ] White Room package contains the dashboard files that previously lived under `template/.crucible/`.
- [ ] Client unit tests and typecheck pass from the Client package (including Studio copy tests, still green).
- [ ] A local Client run can still resolve harness content from the sibling Harness package without network.

## Implementation & Testing Notes

- Prior art: `cli/src/cli/npx-entry.test.ts` currently asserts the git npx root payload; rewrite it to assert the root is a workspace without a product bin.
- `resolveSourceRoot` today looks for `../template` from the Client package root. After the move the sibling is `../harness` and `isTemplateRoot` must still mean “has `agents/skills`”.
- `generate-catalog` and install fixtures that write `agents/skills` under a fake source root stay valid.
- Do not edit consumer `setup-harness` or root README in this ticket.

## Comments

- 2026-12-22: Implemented. `cli/` and `template/` moved under `packages/{client,harness,white-room}`.
