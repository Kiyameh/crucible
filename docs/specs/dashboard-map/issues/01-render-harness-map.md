Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Render the harness map from the graph JSON and let a person inspect a node.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#10
- **Relevant Decisions:** no framework; columns and always-on rail; sheet on select; keyboard and Escape; offer and failed installs stay off the map.

## Scope & Target Modules

- Create `app/ui/index.html`, `app/ui/map.css`, and `app/ui/map.js`.
- Serve must deliver those files at `/`.
- Do not add a bundler.

## Acceptance Criteria

- [ ] The page shows phase columns and the always-on rail for a fixture with mixed skills.
- [ ] Empty optional phases are omitted.
- [ ] Stack skills are grouped by technology.
- [ ] Broken and gap states include visible text.
- [ ] Click or Enter opens the sheet; Escape closes it.
- [ ] Always-on edges appear only for the selected node.
- [ ] Browser verification of load, click, keyboard, and always-on-only layout is done.

## Implementation & Testing Notes

- Skip link, single h1, visible focus, lang on html.
- Nodes that are gaps are not catalog ghost nodes; a gap is shown on the sheet and as a label on the dependent node if needed.
