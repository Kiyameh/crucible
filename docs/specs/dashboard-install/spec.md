Status: draft

## Problem Statement

A project that already has the Crucible harness has no independent way to add the dashboard. The harness installer must not grow a dashboard flag, and the dashboard must not be copied into a project that has no harness.

## Solution

A second installer copies a self-contained dashboard runtime into the project. It requires the harness lockfile, overwrites a previous dashboard copy, and leaves harness files untouched.

## User Stories

1. As a project owner, I want to install the dashboard with its own command, so that I can add it without re-running harness setup.
2. As a project owner, I want the installer to refuse a project without a harness lockfile, so that I do not get a map with nothing to read.
3. As a project owner, I want the dashboard copied into a dedicated project folder, so that I can start it later without the Crucible checkout.
4. As a project owner, I want reinstall to replace the previous dashboard copy, so that I get the version I just ran.
5. As a project owner, I want install to leave skills, rules, docs, and the lockfile unchanged, so that adding the dashboard cannot rewrite the harness.
6. As a project owner, I want `--target` and `--help`, so that I can install into another directory and read usage.
7. As a project owner, I want the installed copy to run without a local npm install, so that serve works from the copied files.

## Implementation Decisions

- Default command with no subcommand installs. Serve is a separate subcommand owned by the serve feature.
- Harness presence is the lockfile at the target root. A skills folder alone is not enough.
- Destination is a hidden Crucible dashboard folder under the project root.
- The copy contains compiled runtime, static UI, and the offer catalog. It does not contain `node_modules`.
- Reinstall deletes and rewrites the destination folder.
- Missing lockfile exits with code 1 and a message on stderr.
- Success exits 0 and prints the destination path.
- The harness lockfile is not modified. Unknown extra fields are ignored.

## Testing Decisions

- Tests invoke the install entry with a temporary target. They assert exit behavior, copied files, and that harness files stay the same.
- Cases: missing lockfile, successful copy, reinstall overwrite, `--target`, `--help`.
- Prior art: harness CLI tests with temporary directories.

## Out of Scope

- Graph calculation, HTTP, map UI.
- Harness wizard, skills selection, lockfile writes.
- Publishing to npm.

## Further Notes

- Seam: the install command / install function against a real filesystem fixture.
