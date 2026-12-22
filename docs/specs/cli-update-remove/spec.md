Status: draft

## Problem Statement

After install, a project owner has no supported way to refresh skills and rules from the pinned Harness or to delete them. Re-running `install` only updates items that stay selected in that wizard. Uninstall does not exist. Routers must not disappear. Docs must not be rewritten by a refresh command.

## Solution

Crucible CLI grows `update` and `remove`. `update` compares installed skills and rules to the Harness SHA and third-party pins of the running CLI, shows the same preview-and-approve apply as install-on-existing, and overwrites only marked items. `remove` deletes selected skills and optional rules from disk and the lockfile. Context routers cannot be removed. Docs are not in either command.

This spec requires the install spec’s lockfile, hashes, preview port, and SHA pin.

## User Stories

1. As a project owner, I want `crucible-cli update` to refresh installed skills and rules, so that I do not re-run the full install wizard to pick them again.
2. As a project owner, I want `update` to use the Harness SHA and catalog pins of the CLI I am running, so that “latest” means this CLI release.
3. As a project owner, I want `update` to pre-select items whose content hash differs from the remote tree, so that I start from real diffs.
4. As a project owner, I want unchanged items visible and unchecked, so that I can still force a rewrite if I want.
5. As a project owner, I want routers included in `update`, so that context routing rules can move forward with the CLI.
6. As a project owner, I want docs excluded from `update`, so that local context prose is not refreshed by this command.
7. As a project owner, I want the same preview list, per-item diff, and single confirm as install-on-existing, so that overwrite is never silent in a TTY.
8. As a project owner, I want cancel or decline to write nothing, so that I can abort a bad refresh.
9. As a project owner, I want only marked items written, so that destilding skips an item.
10. As a project owner, I want third-party skills updated to the catalog pin of this CLI, so that upstream HEAD is not fetched.
11. As a project owner, I want a failed third-party update recorded in `failed` while others continue, so that one clone does not abort the command.
12. As a project owner, I want `update` to rewrite lockfile pins and hashes for items it applied, so that inventory matches disk.
13. As a project owner with unmanaged orphans, I want `update` not to overwrite them unless I adopted them first, so that unknown files stay unknown.
14. As a project owner with no lockfile and no adopted inventory, I want `update` to explain that there is nothing managed to refresh, so that the command does not invent a selection.
15. As an agent or CI job, I want `update --skills` and `--rules` plus `--yes` without a TTY, so that refresh is scriptable.
16. As an agent or CI job, I want `update --all` in non-TTY to mean every managed skill/rule that has a remote diff, so that CI does not list names.
17. As a project owner, I want `--yes` on a TTY to error for `update`, so that preview cannot be skipped.
18. As a project owner, I want `crucible-cli remove` to let me pick installed skills and optional rules, so that I can drop parts of the harness.
19. As a project owner, I want `remove` to pre-select nothing, so that I do not delete by accident.
20. As a project owner, I want a “all removable” action that excludes the two context routers, so that bulk delete cannot blind the context store.
21. As a project owner, I want `remove` to refuse deleting `project-context` and `style-context`, so that routers stay on disk even if named in flags.
22. As a project owner, I want `remove` to leave docs alone, so that context files are not deleted here.
23. As a project owner, I want a recap and confirm before deletes in a TTY, so that I see paths that will go.
24. As a project owner, I want a confirmed `remove` to delete the skill directory or rule file and drop it from the lockfile, so that inventory matches disk.
25. As a project owner, I want cancel on `remove` to delete nothing, so that backing out is safe.
26. As an agent or CI job, I want `remove --skills` / `--rules` / `--all` plus `--yes` without a TTY, so that cleanup is scriptable.
27. As a project owner, I want `--help` to list `update` and `remove` with those flags, so that the commands are discoverable.
28. As a project owner with a TTY and no subcommand, I want the command menu to include `update` and `remove`, so that I can reach them without typing verbs.
29. As a project owner, I want unknown names in `update`/`remove` flags to warn and skip, so that a typo does not abort the whole run after other items are valid.
30. As a project owner, I want `unchanged` items on `update` not written unless I mark them, so that hashes stay stable.
31. As a developer of the CLI, I want both commands to reuse install’s preview and inventory seams, so that overwrite policy does not fork.
32. As a project owner, I want interactive success to print a short human summary (updated or removed counts, lockfile path, failed fetches), so that I do not parse JSON in a TTY.
33. As an agent, I want non-interactive success to print the lockfile JSON on stdout, so that automation matches `install`.

## Implementation Decisions

- `update` apply set is lockfile items with `kind` skill or rule. Docs are ignored. Remote tree is the running CLI’s Harness SHA plus catalog third-party pins. Compare `contentHash` to the hash of that remote item.
- TTY `update`: pre-check items where hashes differ; show unchanged unchecked; reuse the preview port (list, diffs, one confirm). Non-TTY: `--skills` and `--rules` select by name; `--all` selects every skill/rule with a hash mismatch (not unchanged); `--yes` required to apply; `--yes` on TTY errors.
- After a successful apply, lockfile updates pin, hash, and `sourceRevision`/`installerVersion` as install does. Unapplied items keep old records.
- `remove` set is lockfile skills plus optional rules. Routers are never removable: omitted from TTY “all”, and flags that name them warn and skip. Docs never listed. TTY starts with none checked. Confirm lists dest paths. Delete skill directories or rule files then drop records.
- Non-TTY `remove` requires `--skills` and/or `--rules` and/or `--all` plus `--yes`. `--all` means every removable item (routers excluded). TTY `--yes` errors.
- Orphans: neither command writes or deletes unmanaged paths. If the lockfile is missing or has no skill/rule records, the command errors with a message to run `install` or adopt.
- Command menu (TTY, no args) lists `install`, `update`, and `remove` (and `propose` only if that spec already shipped; this spec adds the two verbs it owns).
- Third-party update failure: same `failed` behavior as install; other items continue.
- Shared preview and inventory modules from the install spec are the only apply path. This spec does not add a silent overwrite.

## Testing Decisions

- Tests run `update` and `remove` through parse + command handlers with fake wizard/preview ports and temp trees. Seed a lockfile and disk files; fake remote trees by `--source` or injected source root.
- Assert: preselect only hash mismatches; decline writes nothing; marked changed item overwritten and hash updated; docs files untouched; routers skipped on remove even with `--all`; skill dir gone and lockfile record gone; non-TTY without `--yes` does not write; TTY plus `--yes` errors; missing lockfile errors; unmanaged extra files remain.
- Prior art: install apply/preview tests once they exist; `run-cli` / `parse-args` / `install-harness` tests.
- Do not spawn Clack or real git remotes.

## Out of Scope

- Changing `install` selection (already specified).
- `propose`.
- Updating or removing docs.
- Removing context routers.
- Live HEAD of third-party remotes.
- White Room.
- Migrating lockfile shape (install spec owns that).

## Further Notes

- Seam: same inventory + preview + apply as install, with command-specific selection defaults.
- Trade-off: `update --all` is “all diffs”, not “all installed”, so CI does not rewrite unchanged trees.
- Assumption: install spec already landed lockfile `kind`/`contentHash` and the preview port.
