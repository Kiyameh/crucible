Status: draft

## Problem Statement

`crucible-cli install` still bootstraps like the POC: always-on skills, all rules and docs that are missing, skills overwritten without a preview, and a lockfile that only lists skills. A project owner cannot choose context files or optional rules, cannot see dependencies before they land, and cannot trust a second install to update existing items safely. The CLI also fetches harness content from a moving branch while the catalog is frozen in the tarball, so wizard names and files on disk can diverge.

## Solution

`install` becomes the full first-time and additive installer for Crucible CLI. The CLI release pins the Harness tree to a git SHA that matches the bundled catalog. The wizard asks for every optional skill (dependencies visible and mandatory), for `clean-code` and `clean-workflow`, and for each context doc file. Two context-router rules always install. Selected new items copy onto disk. Skills or rules that already exist go through preview then approval then overwrite. Context docs with content are never overwritten. The lockfile records skills, rules, and docs with pins and content hashes. Disk without a trustworthy lockfile is orphaned until the owner adopts it.

This spec requires Crucible CLI identity (`crucible-cli`, `install` subcommand) already shipped.

## User Stories

1. As a project owner, I want `install` to fetch Harness content at the SHA baked into that CLI release, so that the catalog and the tree match.
2. As a developer of Crucible, I want that SHA stored as `harnessRef.ref` on the CLI package, so that a published CLI does not follow `main`.
3. As a developer working in this workspace, I want a sibling Harness package or `--source` / `CRUCIBLE_SOURCE` to skip network fetch, so that tests and local runs stay offline.
4. As a project owner, I want a failed or incomplete Harness fetch to abort before a success lockfile, so that an empty install is not recorded as success.
5. As a project owner, I want no skill installed unless I select it or it is a dependency of a selected skill, so that always-on categories are gone.
6. As a project owner, I want former always-on phases (config, tools, documentation, core) to appear as wizard screens, so that I can opt into those skills.
7. As a project owner, I want Stack to remain a filterable technology multiselect, so that I do not pick each stack skill by name.
8. As a project owner, I want each skill option to show its declared dependencies, so that I see what else will land.
9. As a project owner, I want a recap that lists skills I picked versus skills pulled as dependencies, so that the extra installs are explicit.
10. As a project owner, I want dependency closure to be mandatory, so that I cannot drop `grill-me` while keeping `conceptualize`.
11. As a project owner, I want unknown skill or technology flags to warn and continue, so that non-TTY scripts match today’s tolerance.
12. As a project owner, I want `project-context` and `style-context` rules always installed, so that the context store has its routers.
13. As a project owner, I want to choose `clean-code` and `clean-workflow` explicitly, so that those rules are optional.
14. As a project owner, I want to choose each `docs/context` file individually, so that unused topics do not appear as files.
15. As a project owner, I want that doc picker on one filterable screen with the domain in the hint, so that I am not walked through five folders.
16. As a project owner, I want unselected context files absent on disk, so that missing means “no convention” as the routers already teach.
17. As a project owner, I want no empty domain directories created for unselected docs, so that the tree only exists where I chose files.
18. As a project owner, I want `.cursor/skills` and `.cursor/rules` created when install writes skills or routers, so that Cursor has a place to read them.
19. As a project owner, I want `docs/GLOSSARY.md`, `docs/adr/`, and `docs/specs/` omitted from this picker, so that knowledge-store and specs-store own those paths.
20. As a project owner, I want a first-time copy of a new skill, optional rule, or selected doc to write files without a diff preview, so that empty disk is fast.
21. As a project owner, I want a skill or optional rule that already exists to preview as `new` / `changed` / `unchanged`, so that I see the overwrite.
22. As a project owner, I want to uncheck items in that plan, open a unified diff per changed item, and confirm once, so that only marked items write.
23. As a project owner, I want cancel or declined confirm to write nothing in that apply step, so that backing out is safe.
24. As a project owner, I want `unchanged` items not rewritten, so that install does not touch matching files.
25. As a project owner, I want the preview unit to be a skill directory or a single rule file, so that I do not approve file-by-file inside a skill.
26. As a project owner, I want a context doc that already has content skipped (no preview, no overwrite), so that local conventions survive a second install.
27. As a project owner, I want a missing or empty context file I select on a later install filled from the Harness, so that empty is not “already installed”.
28. As a project owner, I want a second `install` to pre-select items already in the lockfile, so that I add skills without re-picking everything.
29. As a project owner, I want unchecking a previously installed item on `install` to leave it on disk, so that uninstall is `remove`, not `install`.
30. As a project owner, I want dependency closure recomputed from the current selection (already installed plus newly marked), so that new picks still pull deps.
31. As a project owner, I want third-party skills fetched at the pin in this CLI’s catalog, so that “latest” is a Crucible release, not upstream HEAD.
32. As a project owner, I want a failed third-party fetch recorded under `failed` while other items continue, so that one remote does not abort the install.
33. As a project owner, I want `crucible-lock.json` to list every installed skill, rule, and doc with origin, dest, pin, and content hash, so that later commands have inventory.
34. As a project owner, I want lockfile `installerVersion` to be the CLI version and `sourceRevision` the Harness SHA actually used, so that tool and content pins stay distinct.
35. As a project owner with `.cursor/` or `docs/context` and no lockfile, I want those paths treated as orphans, so that the POC is not assumed managed.
36. As a project owner, I want `install` to offer adopt (record current hash and catalog pin when the path matches) or leave orphans unmanaged, so that I choose before overwrite.
37. As a project owner, I want a Client-era lockfile that only lists skills migrated as `kind: skill`, with extra rules/docs on disk treated as orphans, so that a POC install is not thrown away.
38. As an agent or CI job, I want `--skills`, `--technologies`, `--rules`, and `--docs` to select without a TTY, so that install stays automatable.
39. As an agent or CI job, I want `--yes` to accept overwrite of existing skills/rules I already selected by flags, so that CI can apply without a pager.
40. As an agent or CI job, I want `--yes` on a TTY to error, so that interactive preview cannot be skipped.
41. As an agent or CI job, I want missing TTY without selection flags to error, so that the wizard is never driven by a pipe.
42. As a project owner in a TTY, I want a recap and confirm before the first write of a greenfield install, so that I can abort a bad selection.
43. As a project owner, I want routers that already exist to use the same preview-and-overwrite path as other existing rules, so that router updates are visible.
44. As a developer of the CLI, I want setup logic to keep talking to a wizard port, so that tests never load Clack.
45. As a developer of the CLI, I want content hash to be SHA-256 over the item’s files (posix paths, sorted), so that `changed` is deterministic.
46. As a Cursor agent following setup-harness, I want that skill to describe the new install choices and non-TTY flags, so that I do not teach always-on.

## Implementation Decisions

- `harnessRef.ref` on a published CLI is a full git commit SHA of this repo at the release that produced the bundled catalog. Fetch uses that SHA. Workspace sibling Harness, `--source`, and `CRUCIBLE_SOURCE` keep precedence over fetch. `sourceRevision` in the lockfile is the SHA of the tree actually copied (fetched pin or `rev-parse` of the local Harness).
- Catalog generation stays a release-time artifact bundled in the CLI. Always-on categories are not consulted during selection. Transitive dependencies use the existing skill dependency resolver; the wizard cannot omit a pulled dependency except by unselecting every depender.
- Wizard phases: every catalog phase that has optional skills, including config, tools, documentation, and core. Empty phases skipped. Stack stays technologies. Intro copy states that selected skills install with their dependencies.
- Rules: routers `project-context` and `style-context` always in the apply set. `clean-code` and `clean-workflow` are a dedicated multiselect (not always-on).
- Docs: one filterable multiselect of canonical files under `docs/context` (hint: domain). Unselected files are not created. Parent directories exist only when at least one selected file lives there. GLOSSARY, adr, and specs trees are not in the picker.
- Apply plan statuses: `new` (copy), `changed` (diff, needs confirm), `unchanged` (skip write). Greenfield `new` items do not require the diff step; existing skills/rules always show the plan. Context docs with non-empty content are omitted from overwrite even if selected. Empty or missing selected docs are `new`.
- Preview port (TTY): list with status, destild, per-item unified diff for `changed`, one confirm. Cancel or decline: no writes from that apply. Item unit: skill directory or one rule file.
- `--yes` is valid only when stdin is not a TTY. On a TTY it errors before menus. Non-TTY requires explicit selection flags; `--yes` does not invent a list. Non-TTY success still prints lockfile JSON.
- Lockfile header: `catalogVersion`, `installerVersion`, `sourceRevision`. `installed` entries use `kind: skill | rule | doc`, `name`, `origin`, `dest`, `pin` (Harness SHA or third-party SHA; null only if no pin applies), `contentHash`. `failed` stays third-party fetch failures. Paths in the lockfile are posix.
- Legacy skill-only lockfile: each old installed skill becomes `kind: skill` (hash computed from disk if present). Rules and docs on disk not in that list are orphans. Missing lockfile with harness-looking paths: all orphans. Adopt records matching catalog/router/doc identities; unmanaged paths are never overwritten without going through preview after adopt, or they stay untouched if left unmanaged.
- Third-party pins are the stubs in the running CLI catalog. Update-of-pin is a later CLI release, not live HEAD.
- `install` never deletes an item because it was unchecked. Removal is another spec.

Shape (from this design, not production code):

```ts
type ItemKind = "skill" | "rule" | "doc";

type InstalledItem = {
  kind: ItemKind;
  name: string;
  origin: "own" | "inspired_by" | "third_party";
  dest: string;
  pin: string | null;
  contentHash: string;
};

type CrucibleLockfile = {
  catalogVersion: string;
  installerVersion?: string;
  sourceRevision?: string;
  installed: InstalledItem[];
  failed: Array<{
    name: string;
    remote: string;
    pin: string;
    dest: string;
    error: string;
  }>;
};
```

## Testing Decisions

- Tests drive `install` through parse + setup/apply with a fake wizard (and a fake preview port). Temp directories hold source and target trees. Git fetch is faked at the spawn seam already used by harness fetch tests.
- Assert: no always-on skills in the lockfile unless selected or pulled as deps; routers present without being offered as optional rules; unselected context paths absent; selected existing skill goes through preview and does not write on decline; empty doc is filled; non-empty doc is kept; second install does not delete unchecked installed skills; `--yes` with `isTty` throws; non-TTY without flags throws; lockfile contains rule and doc records; SHA pin is what fetch is asked to use; legacy lockfile skills are adopted as skills.
- Prior art: `install-harness`, `run-setup`, `run-cli`, `wizard-model`, `fetch-harness`, `resolve-skills` tests.
- Do not spawn Clack. Do not hit real GitHub.

## Out of Scope

- `update`, `remove`, and `propose` commands (they consume this lockfile later).
- Changing White Room.
- Semver per skill.
- Publishing the Harness package.
- CI that writes the SHA (human or later release work may set `harnessRef.ref`; install must honor whatever SHA is on the package).
- Filling GLOSSARY, adr, or specs during install.
- Agent-driven Clack.

## Further Notes

- Seam: `runSetup` / apply function + wizard port + preview port + lockfile read/write. Clack stays an adapter.
- Trade-off: baking a Harness SHA into the CLI couples content updates to a CLI release. That is the point: catalog and tree stay aligned.
- Assumption: identity spec already moved the package and `install` subcommand.
- `update` will reuse the preview port and lockfile. This spec must not hide those types inside install-only modules if a later command needs them; keep inventory and preview at a shared seam.
