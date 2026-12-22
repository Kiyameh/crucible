Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Ship a White Room CLI that copies the packaged dashboard tree into `<target>/.crucible/` and does not start the server.

## Context & Spec Reference

- **Satisfies User Stories:** #2, #7, #8, #16, #17, #18, #19, #20, #21, #22, #23, #33, #34, #42, #45, #47
- **Relevant Decisions:** bin `crucible-white-room`; `--target` default cwd; silent full replace; no lockfile; no harness required; no HTTP listen; chrome still says Crucible; serve remains `node .crucible/serve.mjs`.

## Scope & Target Modules

- `packages/white-room`: CLI entry, arg parse, copy implementation, tests, `package.json` `bin`.
- Dashboard tree already in this package from issue 01. Copy that tree to `<target>/.crucible/`.
- Existing serve/inventory tests in the Client package (`cli/src/studio/*`) must live with White Room if they are still under Client after the move; this ticket owns making them run from the White Room package. Do not change inventory layout or chrome copy.
- Do not publish to npm here. Do not edit `setup-harness` here.

## Acceptance Criteria

- [ ] Running the White Room CLI with `--target <empty-project>` creates `.crucible/` with the shipped dashboard files, including `serve.mjs`.
- [ ] A second run deletes extra files that were in destination `.crucible/` and writes the shipped tree.
- [ ] The CLI does not write `crucible-lock.json`.
- [ ] The CLI succeeds when `.cursor/` and `docs/` are missing.
- [ ] Default target is cwd when `--target` is omitted (assert via parse, same as Client).
- [ ] `--help` / `-h` mention `--target` and that the command copies into `.crucible/` (not that it starts a server).
- [ ] Tests do not call `listen` for this copy seam.
- [ ] Existing serve tests still pass against the shipped tree (loopback inventory unchanged).

## Implementation & Testing Notes

- Prior art: Client `parse-args.ts` for `--target` / `--help`; `install-harness.test.ts` Studio replace tests for “extra destination files gone”.
- Copy the directory as a whole (rm + copy, or equivalent replace), same fail-loud behavior if the shipped tree is missing.
- Keep chrome product string `Crucible` in the HTML already in the tree.

## Comments

- 2026-12-22: Implemented. White Room CLI copies `tree/` into `<target>/.crucible/` and replaces it.
