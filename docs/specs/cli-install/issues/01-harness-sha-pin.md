Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Fetch Harness content using `harnessRef.ref` as a git commit SHA that matches the bundled catalog, with sibling/`--source` still winning locally.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#4, #34
- **Relevant Decisions:** published CLI pin is a full SHA; fetch uses that SHA; local source precedence unchanged; failed fetch does not write a success lockfile.

## Scope & Target Modules

- `packages/cli/package.json` `harnessRef` (set `ref` to a SHA in tests via fixture; production value is the repo commit used to generate the catalog—use current HEAD SHA when changing the default in this repo).
- `packages/cli/src/cli/fetch-harness.ts` and `fetch-harness.test.ts`: clone/checkout the pin as a SHA (not `--branch main` as the only path).
- `readHarnessRef` validation: `ref` is a non-empty string (SHA). Tests fake spawn as today.
- Do not change wizard selection or lockfile schema yet. Do not add publish CI.

## Acceptance Criteria

- [ ] Fetch is invoked with `harnessRef.ref` from the CLI package, not a hard-coded `main` default, when no local source exists.
- [ ] Tests prove a SHA ref is passed to git spawn.
- [ ] Missing `agents/skills` after fetch still throws and writes no lockfile.
- [ ] `--source`, `CRUCIBLE_SOURCE`, and sibling `packages/harness` still skip fetch.

## Implementation & Testing Notes

- Prior art: `fetch-harness.test.ts`, `resolve-source-root.test.ts`.
- `git clone --branch` does not accept arbitrary SHAs; follow the third-party fetcher pattern (clone then checkout pin) or `clone --depth` + fetch SHA. Tests should not require network.

## Comments
