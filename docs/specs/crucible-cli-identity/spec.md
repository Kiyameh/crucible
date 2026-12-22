Status: draft

## Problem Statement

The harness installer is still named Client, lives in a `client` package, and exposes a single unnamed command. Project owners and agents follow docs that say `@kiyameh/crucible` and `packages/client`. That identity does not match Crucible CLI. Other lifecycle commands cannot land until the public name, the bin, and a subcommand router exist.

## Solution

The installer product is Crucible CLI. It lives in the CLI package of this workspace, publishes as `@kiyameh/crucible-cli`, and the executable is `crucible-cli`. The first command on that bin is `install`, which keeps today’s harness copy behavior. A TTY with no subcommand opens a command menu that lists only commands this spec ships. Git install uses the CLI package path. The old npm name is not an alias.

## User Stories

1. As a project owner, I want the installer called Crucible CLI, so that the product name matches how we talk about it.
2. As a project owner, I want to run `npx --yes @kiyameh/crucible-cli`, so that the npm name is the CLI, not a generic “crucible” package.
3. As a project owner, I want the executable named `crucible-cli`, so that global and npx invocations share one command.
4. As a project owner, I want `crucible-cli install` to install the harness, so that install is an explicit verb.
5. As a project owner with a TTY, I want `crucible-cli` with no subcommand to open a command menu, so that I do not have to remember verbs.
6. As a project owner in that menu, I want only `install` listed, so that the CLI does not advertise commands that do not exist yet.
7. As a project owner, I want choosing `install` from the menu to run the same flow as `crucible-cli install`, so that the menu is not a second product.
8. As an agent or CI job, I want `--skills` and/or `--technologies` without a subcommand to mean `install`, so that existing non-TTY invocations keep working after the rename.
9. As an agent or CI job, I want a missing TTY without selection flags and without a subcommand to fail with a clear error, so that the job does not wait on a menu.
10. As a project owner, I want `--target` on `install` with cwd as the default, so that I can install into another directory.
11. As a project owner, I want `--yes`, `--source`, `--catalog`, and `--help` to keep their current meaning on `install`, so that scripts and local harness overrides still work.
12. As a project owner, I want `-h` / `--help` to describe Crucible CLI, the `install` command, and the no-argument menu, so that help matches the bin.
13. As a project owner on an unreleased SHA, I want `npx --yes github:Kiyameh/crucible#path:packages/cli`, so that git fallback points at the CLI package.
14. As a project owner, I want the repository root to stay a private workspace without a product bin, so that one git URL does not become two CLIs.
15. As a developer of Crucible, I want the CLI package folder to be the workspace CLI package, so that paths and workspaces match the product.
16. As a developer of Crucible, I want the CLI package version to stay independent of White Room and of the unpublished Harness, so that we can tag CLI releases alone.
17. As a developer of Crucible, I want git tags for CLI releases named `cli-vX.Y.Z`, so that they do not collide with other products in this repo.
18. As a developer of Crucible, I want no npm alias from `@kiyameh/crucible` to the new package, so that the POC name is retired.
19. As a Cursor agent following setup-harness, I want that skill to name `npx --yes @kiyameh/crucible-cli` and the git `#path:packages/cli` fallback, so that I do not send people to Client or `packages/client`.
20. As a developer of Crucible, I want this repo’s context docs and README to call the installer Crucible CLI and to use the new package path, so that agents working here do not teach the old names.
21. As a project owner, I want `install` in this phase to keep always-on categories, skill replace, and missing-only rules and docs, so that identity work does not change what lands on disk.
22. As a project owner, I want `install` to keep writing `crucible-lock.json` in the current skill-ticket shape, so that lockfile migration waits for the install spec.
23. As a project owner, I want White Room’s command and package unchanged, so that renaming the installer does not rename the dashboard.
24. As a developer of the CLI, I want existing setup tests to keep driving an injected wizard port, so that the rename does not require a real TTY.
25. As a developer of the CLI, I want package metadata tests to assert the new name, bin, workspaces entry, and git path, so that a leftover Client name fails CI.
26. As a project owner, I want interactive `install` to still show the Clack intro/outro and skill menus, so that the TUI does not regress while we only change identity.
27. As a project owner, I want non-interactive `install` to still print the lockfile JSON on stdout, so that automation keeps a parseable result.
28. As a developer of Crucible, I want catalog fetch fallback URLs that mention the CLI package path, not the Client package path, so that a missing bundled catalog still resolves.
29. As a developer of Crucible, I want local `npx tsx` from the CLI package to remain the in-repo way to run the bin, so that we can develop without publish.
30. As a project owner, I want unknown subcommands to fail with usage text, so that a typo is not treated as a flag soup.

## Implementation Decisions

- Product copy is “Crucible CLI”. Machine names: npm `@kiyameh/crucible-cli`, bin `crucible-cli`, workspace folder the CLI package. Display language of the TUI stays English.
- The workspace lists the CLI package, Harness, and White Room. The root stays private and has no product bin. Root scripts that prefixed the Client package prefix the CLI package instead.
- Argument parse accepts an optional first positional command. `install` selects the current setup+copy pipeline. `--skills` or `--technologies` without a positional command selects `install`. `--help` / `-h` at the top level prints CLI usage including the `install` command.
- No positional command, TTY, no selection flags: command menu whose only action is `install`. Cancel on that menu writes nothing and exits 0.
- No positional command, no TTY, no selection flags: error that tells the caller to pass `install` and/or selection flags. Same spirit as today’s interactive-without-TTY error.
- `update`, `remove`, and `propose` are not parsed as supported commands. They are not listed in `--help`. An unknown command is an error with usage.
- `install` keeps current flag set and current disk policy: always-on categories from the catalog, skills replaced, rules and docs copied only when missing, third-party pins from the bundled catalog, lockfile skill ticket unchanged.
- Git fallback documented and tested as `#path:packages/cli`. Catalog remote fallback, if it encodes a repo path, uses that CLI package path.
- `harnessRef` stays the git remote, ref, and harness path declared on the CLI package. This spec does not change `ref` from a branch to a SHA.
- Release convention: bump only the CLI package version; tag `cli-v` plus that version. This spec documents the convention. It does not add CI publish.
- Consumer skill `setup-harness` (shipped harness and this checkout), root README, and Crucible context docs that name the Client or `packages/client` as the installer are updated. White Room npm name and bin stay as they are. Historical specs under `docs/specs/` are not rewritten.
- Tests that asserted `@kiyameh/crucible`, bin `crucible`, workspaces `packages/client`, or `#path:packages/client` assert the new identity instead.

## Testing Decisions

- Tests observe argv parse, help text, package metadata, workspace membership, and that `install` still writes a harness through the existing setup seam (injected wizard, temp directory). They do not spawn Clack, npm publish, or git clone of GitHub unless an existing fetch test already fakes spawn.
- A metadata test fails if the CLI package name, bin key, or workspace folder still use Client identity.
- Parse tests fail if `--skills` without a subcommand is not treated as `install`, if a TTY-less no-arg run does not error, or if `update` is accepted as a real command.
- Setup/install tests from the current CLI package remain the prior art: `npx-entry`, `parse-args`, `run-cli`, `run-setup` with a fake wizard.
- Do not require a published npm package to prove identity.

## Out of Scope

- New `update`, `remove`, or `propose` behavior.
- New lockfile fields, content hashes, orphan adoption.
- Pinning `harnessRef.ref` to a commit SHA.
- Changing always-on, rule/doc overwrite, or the install wizard phases.
- Publishing to npm or adding GitHub Actions.
- An npm alias for `@kiyameh/crucible`.
- Renaming White Room or dashboard chrome.
- Rewriting historical feature specs that mention Client.

## Further Notes

- Seam: argument parse plus `runCli` dispatch. `install` reuses `runSetup` → `installHarness`. Wizard port stays the TTY boundary.
- Trade-off: `install` still behaves like the POC so this spec is shippable without the later lifecycle specs. `--help` omits future verbs on purpose.
- Assumption: selection flags without a subcommand stay an install alias so agents that still omit `install` do not break during the rename window.
- Later specs add commands to the parser, the menu, and `--help`. They do not rename the package again.
