Status: draft

## Problem Statement

Crucible ships as one git package: installer, harness content, and local dashboard share a tree, a command, and a release. A project owner cannot install the dashboard without the harness installer. The installer cannot fetch harness content as its own artifact. Updating the dashboard requires a harness reinstall with a Studio flag. The public command is a git path into this repo, and the package is not on npm.

## Solution

Crucible becomes three packages in one repository. The Client installs a harness only. White Room installs the dashboard tree into a project with its own command. The Harness is content the Client fetches by pin. Public install is npm for the two CLIs. Git subdirectory paths remain a fallback. The dashboard still serves with Node from the copied folder. This phase does not make either CLI harness-agnostic.

## User Stories

1. As a project owner, I want to install only the harness with one command, so that I do not receive a dashboard folder.
2. As a project owner, I want to install only the dashboard with another command, so that I can preview a project without running the harness installer.
3. As a project owner, I want `npx --yes @kiyameh/crucible` to run the Client, so that I do not use a git path as the default.
4. As a project owner, I want `npx --yes @kiyameh/crucible-white-room` to run White Room, so that the dashboard has a short command too.
5. As a project owner on an unreleased branch, I want git `#path` fallbacks into each package, so that I can try a SHA before npm.
6. As a project owner, I want the repository root not to be an npx product, so that one git URL does not silently mix two CLIs.
7. As a project owner, I want `--target` on both CLIs, so that I can install into a project that is not cwd.
8. As a project owner, I want cwd as the default target, so that a command run inside the project needs no flag.
9. As a project owner, I want the Client to keep `--skills`, `--technologies`, `--yes`, and `--help`, so that existing non-TTY installs still work aside from Studio.
10. As a project owner, I want `--studio` gone from the Client, so that the harness installer cannot copy the dashboard.
11. As a project owner in a TTY, I want the Client wizard not to ask about Studio, so that harness setup ends at skills, rules, and docs.
12. As an agent or CI job, I want a Client run never to create or delete `.crucible/`, so that automation that installed a harness does not touch the dashboard.
13. As a project owner, I want skills replaced and existing rules and docs kept, so that the split does not change harness overwrite policy.
14. As a project owner, I want always-on categories still installed without asking, so that config, tools, documentation, and core still land.
15. As a project owner, I want `crucible-lock.json` written only by the Client, so that the lockfile stays a harness ticket.
16. As a project owner, I want White Room not to write a lockfile, so that dashboard presence is the folder on disk.
17. As a project owner, I want White Room to copy a dashboard tree into `<target>/.crucible/`, so that the project can serve it without npx after install.
18. As a project owner, I want a White Room reinstall to replace that folder entirely, so that stale dashboard files disappear.
19. As a project owner, I want that replace to happen without a confirm prompt, so that the command is non-interactive by default.
20. As a project owner, I want White Room not to start the HTTP server, so that install and serve stay separate steps.
21. As a project owner, I want to start the dashboard with `node .crucible/serve.mjs`, so that an installed copy runs with Node 20 and no extra install.
22. As a project owner, I want White Room to succeed on a project with no skills, rules, docs, or lockfile, so that I can install the dashboard first.
23. As a project owner, I want an empty inventory when those trees are missing, so that the dashboard still opens.
24. As a developer of Crucible, I want the Client package not to include harness files, so that publishing the installer does not ship content.
25. As a developer of Crucible, I want the Client to fetch the Harness from a declared git remote, ref, and path, so that install does not read content from the Client tarball.
26. As a developer of Crucible, I want `--source` to override that pin and point at a local Harness package, so that a monorepo checkout can install without cloning.
27. As a developer of Crucible, I want a sibling Harness package in this repo to resolve without fetch, so that Client tests do not hit the network.
28. As a project owner, I want a missing or invalid fetched Harness to fail the Client before a success lockfile, so that a failed fetch is not an empty install.
29. As a project owner, I want the lockfile `sourceRevision` to record the Harness pin used, so that I can see which content was installed.
30. As a project owner, I want the lockfile `installerVersion` to record the Client version, so that installer and content pins stay distinct.
31. As a developer of Crucible, I want the Harness to live as `agents/skills`, `agents/rules`, and `docs`, so that the Client still maps them onto `.cursor/` and project `docs/`.
32. As a developer of Crucible, I want no harness manifest file in this phase, so that always-on categories and third-party stubs stay in the Client.
33. As a developer of Crucible, I want White Room to keep reading `.cursor/skills`, `.cursor/rules`, `docs`, and `crucible-lock.json`, so that the current dashboard still works on a Client-installed tree.
34. As a project owner, I want the dashboard chrome to still say Crucible, so that this split does not rename the UI.
35. As a developer of Crucible, I want three packages under one workspace, so that Client, Harness, and White Room version independently in one git history.
36. As a developer of Crucible, I want the Harness package unpublished, so that content is only fetched by the Client pin.
37. As a developer of Crucible, I want both CLIs marked publishable on the public npm scope `@kiyameh`, so that the short npx commands can exist.
38. As a Cursor agent following setup-harness, I want that skill to name the two npm commands and omit `--studio`, so that I do not drive a flag that no longer exists.
39. As a developer of Crucible, I want project context docs to describe three packages and the two npm commands, so that agents working on this repo do not send consumers to `#path:cli`.
40. As a project owner, I want the copied dashboard README to say White Room installs this folder, so that I do not look for `--studio` to update it.
41. As a developer of the Client, I want tests to drive setup through the existing wizard port, so that removing Studio does not require a real TTY.
42. As a developer of White Room, I want tests to copy into a temp project and assert disk and argv behavior, so that install is checked without npm or a TTY.
43. As a developer of the Client, I want fetch tests to assert the Harness git path, not a `template/` directory, so that the pin contract is visible.
44. As a project owner, I want `--help` on the Client not to list `--studio`, so that help matches the product.
45. As a project owner, I want `--help` on White Room to list `--target` and the copy behavior, so that the dashboard command is discoverable.
46. As a developer of Crucible, I want `#path:cli` and a root git npx bin to stop being the supported Client entry, so that there is one documented git fallback per package.
47. As a project owner with an existing `.crucible/` from the old installer, I want a White Room install to replace it, so that I can migrate the dashboard without a harness reinstall.
48. As a developer of Crucible, I want Studio copy logic removed from the Client, so that dashboard overwrite policy lives only in White Room.

## Implementation Decisions

- One git repository. Three workspace packages: Client, Harness, White Room. The repository root is a private workspace. It has no product bin and is not published.
- Client npm name is `@kiyameh/crucible`. Bin name is `crucible`. White Room npm name is `@kiyameh/crucible-white-room`. Bin name is `crucible-white-room`. Harness has a private package name and no bin.
- Public commands are `npx --yes @kiyameh/crucible` and `npx --yes @kiyameh/crucible-white-room`. Git fallback is a subdirectory path into each package, not the repo root and not `#path:cli`.
- Both CLIs parse `--target`. Default is cwd. White Room also parses `--help` / `-h`. White Room has no `--yes`, `--studio`, `--skills`, or `--technologies`.
- Client keeps current selection flags, TTY wizard, always-on categories, third-party stubs, skill replace, and missing-only rules and docs. It does not parse `--studio`. It does not prompt for a dashboard. It does not read or write `.crucible/`.
- Client `package.json` declares the Harness pin: git remote, git ref, and repository-relative path to the Harness package. Shape:

```ts
type HarnessRef = {
  remote: string;
  ref: string;
  path: string;
};
```

- Source resolution order for the Client: `--source`, then `CRUCIBLE_SOURCE`, then a sibling Harness package in this workspace, then git fetch of `HarnessRef`. `--source` is the Harness package root (the directory that contains `agents/skills`).
- Git fetch uses sparse checkout of `HarnessRef.path` (not a `template/` directory). After fetch, that directory must contain `agents/skills` or the Client throws before writing a lockfile.
- Catalog generation scans the resolved Harness tree at install time. The Client tarball does not ship harness skills, rules, docs, or a dashboard tree.
- Lockfile schema stays a skill ticket. `installerVersion` is the Client version. `sourceRevision` is the Harness ref actually used (local path or git ref). No Studio or White Room field.
- White Room ships the dashboard tree inside its package. The CLI copies that tree to `<target>/.crucible/`. If the destination folder exists, the CLI deletes it and copies again. No confirmation. Missing harness files in the target are not an error.
- White Room does not bind a port. Serve remains `node .crucible/serve.mjs` and the existing loopback inventory APIs. Inventory layout stays Cursor skills/rules plus `docs` plus optional `crucible-lock.json`. Chrome product label stays `Crucible`.
- No `harness.json` or other harness manifest. Always-on lists and third-party catalog stubs stay Client code.
- This phase prepares both CLIs to publish to the public npm scope. The act of entering npm credentials and running the first publish may be human. Package metadata (`name`, `bin`, `files`, `publishConfig`) must be correct so that publish is the remaining step.
- Consumer skill `setup-harness`, root README, dashboard README, and Crucible context docs (commands, folder structure, repository, deployment, harness notes) follow the new commands and the three-package layout.
- The older Studio-on-installer spec remains historical. New Client behavior supersedes it. Do not keep Studio copy tests green on the Client.

## Testing Decisions

- Tests assert observable CLI and disk behavior at public seams: argument parse, setup with an injected wizard, harness install into a temp directory, harness fetch with a fake git spawn, White Room copy into a temp directory.
- They do not spawn Clack, require a TTY, call npm publish, or bind the dashboard server unless an existing White Room serve test already does.
- Client tests must fail if `--studio` is still parsed, if `.crucible/` is created during a harness install, or if the Client package `files` list includes the Harness or White Room trees.
- Client fetch tests must fail if sparse-checkout still names `template/` or if a missing `agents/skills` after fetch still writes a lockfile.
- White Room tests cover: first copy, full replace (extra files gone), missing harness trees still succeed, `--target` vs cwd, `--help` text, no lockfile written, no HTTP listen.
- Workspace tests (or package manifest tests) assert root has no product bin, Client and White Room names/bins match the public commands, and Harness is private / unpublished.
- Prior art: existing parse-args, run-setup, run-cli, install-harness, fetch-template, and npx-entry tests that inject a fake wizard and write temp trees.

## Out of Scope

- Making the Client install a third-party harness layout or read a harness manifest.
- Making White Room inventory or file APIs understand layouts other than `.cursor/` + Crucible `docs`.
- Versioned overwrite, file-level merge, or a White Room lockfile.
- White Room starting the server from the CLI.
- Renaming dashboard chrome to White Room.
- Publishing the Harness to npm.
- Keeping `#path:cli` or a root git bin as a supported Client entry.
- Changing skill, rule, or docs copy policy for the harness.
- Changing serve bind address, port policy, or inventory JSON shape except as required by the move.

## Further Notes

- Seam for Client: `parseArgs` → `runCli` / `runSetup` → `installHarness`, plus a fetch function whose sparse path is the Harness package. Wizard port stays the TTY boundary.
- Seam for White Room: parse args + copy dashboard tree onto disk. Serve and inventory stay the existing White Room runtime; this spec only changes how that tree lands.
- Trade-off: two short npx commands require npm publish of two CLIs. One git repository cannot offer two root npx products. Git `#path` is the unreleased escape hatch.
- Trade-off: skipping a harness manifest keeps this split a packaging change. Other harnesses stay future work; the Client remains coupled to this Harness's categories and stubs.
- Trade-off: silent replace of `.crucible/` matches the old Studio copy. Fine-grained dashboard updates wait for Client/White Room versioning work.
- Assumption: `CRUCIBLE_SOURCE` remains a Client-only override for the Harness root, same precedence as today relative to `--source`.
