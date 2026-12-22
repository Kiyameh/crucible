Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Make the Client obtain harness content from a declared git pin (or `--source` / sibling / `CRUCIBLE_SOURCE`), and stop treating a `template/` directory as the fetch target.

## Context & Spec Reference

- **Satisfies User Stories:** #24, #25, #26, #27, #28, #29, #30, #31, #32, #43
- **Relevant Decisions:** `HarnessRef` `{ remote, ref, path }` on the Client package; resolution order `--source` → `CRUCIBLE_SOURCE` → sibling Harness → git fetch; sparse-checkout `HarnessRef.path`; fail before lockfile if `agents/skills` is missing; catalog scanned from the resolved tree; no harness manifest; Client `files` do not include the Harness.

## Scope & Target Modules

- `packages/client` package.json: add the Harness pin (this repo remote, ref, `packages/harness`).
- `packages/client/src/cli/fetch-template.ts` (or a renamed fetch-harness module), `fetch-template.test.ts`, `resolve-source-root.ts`, `resolve-source-root.test.ts`, `cli.ts` clone path, `install/types.ts` lockfile `sourceRevision` / `installerVersion` wiring, `install-harness.ts` if it records those fields.
- Client `package.json` `files`: dist only (plus catalog JSON if still generated inside the Client). Must not list the Harness or White Room trees.
- Do not add `harness.json`. Do not remove `--studio` in this ticket. Do not add the White Room CLI.

## Acceptance Criteria

- [ ] Git fetch sparse-checkouts `packages/harness` (or the configured `HarnessRef.path`), not `template/`.
- [ ] Fetch tests use a fake `spawnSync` and assert the sparse path and a missing `agents/skills` error.
- [ ] `--source` / `CRUCIBLE_SOURCE` resolve to a Harness package root and skip clone.
- [ ] Sibling `packages/harness` still resolves offline in this workspace.
- [ ] A failed fetch does not write `crucible-lock.json`.
- [ ] Successful install records Client version as `installerVersion` and the Harness pin/path as `sourceRevision`.
- [ ] Client published `files` do not include harness content.

## Implementation & Testing Notes

- Prior art: `cli/src/cli/fetch-template.test.ts` (mkdir of `TEMPLATE_DIR/agents/skills` after clone). Change the fake checkout dir to the Harness path.
- If `ref` is not `HEAD` of default branch, pass it to `git clone` (`--branch` for tags/branches). Tests should show the ref is used, not only the path.
- Keep always-on categories and third-party stubs in Client catalog code.

## Comments

- 2026-12-22: Implemented. Fetch sparse-checkouts `packages/harness`; sibling resolve is `../harness`.
