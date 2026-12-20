Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Generate the dashboard offer catalog from the template skills and third-party stubs.

## Context & Spec Reference

- **Satisfies User Stories:** #7, #10
- **Relevant Decisions:** dashboard catalog is generated in this repo; the dashboard does not import the harness CLI.

## Scope & Target Modules

- Create `app/src/catalog/` types and catalog generation.
- Create `app/src/generate-catalog-cli.ts`.
- Write `app/catalog/crucible-catalog.json` and copy third-party stub data into `app/catalog/`.
- Do not change the harness CLI catalog generator except if a shared data file must be read as input.

## Acceptance Criteria

- [ ] Running the dashboard catalog generator writes a catalog with name, description, phase, technology, dependencies, and origin for each skill.
- [ ] Always-on categories are config, tools, documentation, and core.
- [ ] Third-party stubs appear in the catalog.
- [ ] Automated tests for catalog generation pass.

## Implementation & Testing Notes

- Mirror the shape of the CLI catalog JSON. Duplicate code. Do not import `cli/`.
- Tests can generate from the real template skills root or from a tiny fixture tree.
