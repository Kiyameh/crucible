Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Build the project harness graph from the offer catalog, lockfile, and skill files.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#6, #8, #9
- **Relevant Decisions:** destination exists only with a skill file; edges come from frontmatter dependencies; failed installs are not nodes.

## Scope & Target Modules

- Create `app/src/graph/` with the public builder and lockfile types.
- Tests live next to the builder.
- Do not add HTTP or UI.

## Acceptance Criteria

- [ ] Installed skills with a skill file are in-project nodes.
- [ ] Missing skill files are broken nodes.
- [ ] Declared dependencies become edges; missing targets are gaps.
- [ ] Failed records are returned and are not nodes.
- [ ] Orphan skill folders are ignored.
- [ ] Offer contains the full catalog.
- [ ] Automated tests for the cases in the spec pass.

## Implementation & Testing Notes

- Parse comma-separated `metadata.dependencies` the same way the CLI does.
- `dest` in the lockfile is a posix path relative to the project root.
