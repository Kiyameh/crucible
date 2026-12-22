Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Copy mapped files into a temp clone and open one `gh` pull request against `main`, using a fork when push to the canonical remote is not allowed.

## Context & Spec Reference

- **Satisfies User Stories:** #1, #8–#12, #14, #24–#25
- **Relevant Decisions:** require `gh` auth; temp clone; one branch, one commit, one PR; base `main`; no token flags; cleanup temp dir; do not mutate consumer lockfile; inject git/`gh` spawn.

## Scope & Target Modules

- Propose runner used by the CLI: clone, copy snapshot from issue 01, commit, `gh pr create`.
- Tests fake `spawnSync` (or injected runner) and assert argv contains `pr create` once, base `main`, and that missing `gh` throws.
- Canonical remote is the same GitHub repo already in `harnessRef.remote`.

## Acceptance Criteria

- [ ] Successful fake `gh` is invoked once per run.
- [ ] Copied files in the temp tree match mapped harness paths.
- [ ] Missing `gh` binary errors before clone completes as a PR (clear message).
- [ ] Unauthenticated `gh` (non-zero status) errors with a message about auth, no consumer disk writes.
- [ ] Runner exposes the PR URL from fake stdout for the CLI to print.
- [ ] Temp clone directory is removed after success and after failure.

## Implementation & Testing Notes

- Prior art: `fetch-harness.ts` / `git-fetcher.ts` spawn fakes and temp dirs.
- Fork vs direct push: if tests cannot distinguish, assert that `gh` is used for PR creation (`gh pr create`) which handles fork workflow; do not implement a hand-rolled token API.

## Comments

- 2026-12-22: `openProposePullRequest` injects `spawnSync` for git/`gh`. Checks `gh --version` then `gh auth status` before clone. Push to origin, else `gh repo fork` + push to `fork`. Always `gh pr create --base main`. Temp dir removed in `finally`.
