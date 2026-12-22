Status: ready-for-agent
Category: chore
Spec: ../spec.md

## Objective

Publish identity of the CLI package is `@kiyameh/crucible-cli` with bin `crucible-cli`, and metadata tests fail on leftover Client names.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#3, #13, #14, #17, #18, #25, #28
- **Relevant Decisions:** no npm alias; git fallback `#path:packages/cli`; independent package version; tag convention `cli-vX.Y.Z` documented in help or package description only as needed for tests; `publishConfig` public.

## Scope & Target Modules

- `packages/cli/package.json`: `name`, `bin.crucible-cli`, description.
- `packages/cli/src/cli/npx-entry.test.ts`: assert name, bin key, workspaces, no root bin, git path comments/constants if any.
- Update `USAGE` / intro strings that say “crucible” as the executable to `crucible-cli`.
- Do not add GitHub Actions. Do not `npm publish`. Do not change `harnessRef.ref` to a SHA.

## Acceptance Criteria

- [ ] Package `name` is `@kiyameh/crucible-cli`.
- [ ] `bin` maps `crucible-cli` to the built CLI entry and does not map `crucible`.
- [ ] Tests fail if workspaces still list `packages/client` or name is `@kiyameh/crucible`.
- [ ] Help text uses `crucible-cli` as the program name.
- [ ] No alias field or extra package for `@kiyameh/crucible`.

## Implementation & Testing Notes

- Prior art: `npx-entry.test.ts` and White Room `package-meta.test.ts`.
- Tag convention can live in README in the next ticket; this ticket only needs package.json + tests + usage program name.

## Comments
