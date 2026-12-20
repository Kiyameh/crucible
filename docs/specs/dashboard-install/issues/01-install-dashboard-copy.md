Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Install a self-contained dashboard copy into a project that already has a harness lockfile.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#7
- **Relevant Decisions:** lockfile is the harness signal; destination folder is overwritten; harness files stay untouched.

## Scope & Target Modules

- Replace the stub CLI with TypeScript install entry.
- Create `app/src/install/` and `app/src/cli/` argument parsing.
- Build must emit a runnable `dist` tree that install can copy.
- Do not implement serve or the map beyond copying whatever UI files the build already ships.

## Acceptance Criteria

- [ ] Install without a lockfile exits 1 and copies nothing.
- [ ] Install with a lockfile writes the dashboard folder with runtime, catalog, and UI.
- [ ] Reinstall replaces the previous copy.
- [ ] `--help` prints usage and exits 0.
- [ ] The lockfile and `.cursor/skills` are unchanged after install.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- `--target` defaults to the current directory.
- The copied CLI must be startable with `node` from the destination folder.
