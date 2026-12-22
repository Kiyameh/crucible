Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Make non-TTY `install` select skills, technologies, rules, and docs by flags, require `--yes` to overwrite existing skills/rules, and reject `--yes` on a TTY.

## Context & Spec Reference

- **Satisfies User Stories:** #11, #38–#41
- **Relevant Decisions:** `--yes` only when not a TTY; non-TTY without selection flags errors; `--yes` does not invent a list; unknown names warn; stdout lockfile JSON on non-interactive success.

## Scope & Target Modules

- `packages/cli/src/cli/parse-args.ts`, `parse-args.test.ts`, `USAGE`.
- `run-cli.ts` / `run-setup.ts` / tests: pass `--rules` and `--docs` (csv of names / dest-relative context ids).
- TTY + `--yes` → error before wizard. Non-TTY + existing items without `--yes` → error, no writes.
- Routers still always apply in non-TTY (no flag required). Optional rules only if `--rules` lists them.

## Acceptance Criteria

- [ ] `--rules clean-code --docs ecosystem/repository,styling/theme` with `--skills` installs that set plus routers and skill deps.
- [ ] Non-TTY without `--skills`, `--technologies`, `--rules`, or `--docs` errors (routers-only is not a valid silent install).
- [ ] Non-TTY overwrite of an existing skill without `--yes` writes nothing.
- [ ] `--yes` with `isTty true` errors and does not open preview.
- [ ] Unknown `--docs` / `--rules` names warn and continue.
- [ ] Success non-TTY prints lockfile JSON.

## Implementation & Testing Notes

- Prior art: `parse-args.ts` csv flags; `run-cli.test.ts` interactive vs JSON stdout.
- Doc flag values should match catalog/wizard ids (e.g. `styling/theme` or filename). Pick one and test it; prefer `domain/filename` without `.md`.

## Comments
