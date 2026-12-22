Status: draft

## Problem Statement

People edit installed skills and rules in the destination repo and have no supported path to send those edits to the Crucible Harness. Manual clone, path mapping, and PR setup do not match a CLI that already knows inventory and hashes.

## Solution

`crucible-cli propose` takes selected own or inspired skills and rules from the destination project, maps them onto the Harness tree, and opens one GitHub pull request against the canonical Crucible repo using `gh`. The owner does not need a local clone of Crucible. Third-party skills and context docs are not proposed.

This spec requires the install spec’s lockfile and hashes. It does not require `update`/`remove`.

## User Stories

1. As a project owner, I want `crucible-cli propose` to open a PR on the canonical Crucible repository, so that harness changes go through review.
2. As a project owner, I want to pick from installed own and inspired skills and rules, so that I do not propose third-party trees upstream.
3. As a project owner, I want items whose local hash differs from the last applied hash marked `modified`, so that I see what I actually changed.
4. As a project owner, I want to include unmodified items if I mark them, so that I can re-send a snapshot on purpose.
5. As a project owner, I want a skill or rule that exists locally and not in upstream to be added in the same PR, so that new harness files are proposable.
6. As a project owner, I want docs excluded from `propose`, so that context prose is not sent as a harness patch this way.
7. As a project owner, I want third-party skills excluded from the list, so that I cannot open a PR that copies Vercel or Firebase files into Crucible.
8. As a project owner, I want one command run to produce one PR, so that I do not get a PR per file.
9. As a project owner, I want the CLI to clone Crucible in a temp workspace, so that I do not maintain a second checkout.
10. As a project owner with push access, I want the branch pushed to the canonical remote, so that `gh` can open a PR directly.
11. As a project owner without push access, I want `gh` to use a fork, so that I can still propose.
12. As a project owner, I want the PR base to be `main`, so that harness changes land on the default branch.
13. As a project owner, I want local `.cursor/skills/...` to map to `packages/harness/agents/skills/...` and rules to `packages/harness/agents/rules/...`, so that the PR touches the shipped tree.
14. As a project owner, I want missing `gh` or missing GitHub auth to fail with a clear error, so that I am not asked to paste a token.
15. As a project owner, I want cancel in the TTY wizard to create no branch and no PR, so that backing out is safe.
16. As a project owner, I want a recap of paths that will be sent before `gh` runs, so that I can abort a wrong set.
17. As an agent or CI job, I want `--skills` and `--rules` plus `--yes` without a TTY, so that propose is scriptable.
18. As a project owner, I want `--yes` on a TTY to error, so that the recap cannot be skipped in interactive use.
19. As a project owner, I want `--help` and the no-arg command menu to list `propose`, so that the verb is discoverable.
20. As a project owner with nothing modified and no selection, I want the wizard to still list installed own items, so that I can propose a snapshot.
21. As a project owner with no managed own skills or rules, I want `propose` to error, so that an empty PR is not opened.
22. As a project owner, I want routers to be proposable, so that a local router edit can go upstream.
23. As a developer of the CLI, I want tests to inject git/`gh` spawns, so that propose is proven without GitHub.
24. As a project owner, I want interactive success to print the PR URL, so that I can open it.
25. As an agent, I want non-interactive success to print the PR URL on stdout, so that automation can capture it.

## Implementation Decisions

- Selection set: lockfile items with `kind` skill or rule and `origin` `own` or `inspired_by`, plus local own/inspired paths that are new relative to the fetched Harness tree. `third_party` never appears. `doc` never appears.
- `modified` means local `contentHash` ≠ hash stored at last apply (lockfile `contentHash`). The wizard shows that flag; it does not hide unmodified rows.
- Mapping: destination skill dest under `.cursor/skills` maps by the same relative path under Harness `agents/skills`. Rule files under `.cursor/rules` map to `agents/rules` by filename. Escape checks used for install apply also apply here: paths may not leave the Harness agents tree.
- Execution: require `gh` on PATH and an authenticated `gh` session. Temp clone of the canonical remote. Copy selected files onto mapped paths. Create one branch, commit, push (fork via `gh` when the user cannot push). `gh pr create` against `main`. Clean up the temp clone. No token flags on the CLI.
- One run, one PR, one commit containing the selected snapshot. PR title/body name the item names; exact wording is implementation-defined as long as tests can see a title that includes those names.
- Non-TTY: `--skills` and/or `--rules` required; `--yes` required to execute `gh`; `--yes` on TTY errors. Unknown names warn and skip.
- Command menu and `--help` include `propose` once this spec ships.
- Failure of `gh` or git after local confirm does not write the destination project (propose does not mutate the consumer lockfile except that it must not). Destination harness files stay as the user had them.

## Testing Decisions

- Tests inject spawn for `git` and `gh` (or a small port wrapping those binaries). They assert mapped destinations, that third-party dests are rejected, that docs are not copied, that cancel does not spawn `gh pr create`, that missing `gh` errors, and that a successful fake `gh` reports a URL.
- Prior art: git fetcher and fetch-harness tests that fake `spawnSync`.
- Do not call real GitHub. Do not require the user to be logged in during unit tests.

## Out of Scope

- Proposing docs, White Room, or CLI source.
- Proposing third-party skills into Crucible.
- Issue-only or gist-only fallbacks.
- Multiple PRs per run.
- Changing install/update/remove disk policy.
- A long-lived clone of Crucible in the destination project.

## Further Notes

- Seam: inventory read + path map + injected git/`gh` runner. TTY still uses the wizard port for select/confirm.
- Trade-off: requiring `gh` drops users without it. That is accepted so auth is the GitHub CLI session, not a token flag.
- Assumption: lockfile hashes from the install spec exist so `modified` is cheap. New files without a lockfile record can still be proposed if they sit on own/inspired dest paths the catalog would use; if that edge is too sharp, the implementation may require a lockfile record and still allow origin own with a dest that upstream lacks (addition).
