Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Render the Skills map from `/api/inventory` with prototype interaction, localStorage votes, and the map model.

## Context & Spec Reference

- **Satisfies User Stories:** #11–#18, #20–#22, #26, #32
- **Relevant Decisions:** Bézier overlay; orange/green; sheet; localStorage path keys; no origin/failed.

## Scope & Target Modules

- `template/.crucible/index.html` map landmarks
- `template/.crucible/skills-map.js` (page script)
- `cli/src/studio/serve.test.ts` Skills page assertions
- Do not change Rules/Docs interiors. Do not mutate skills on disk.

## Acceptance Criteria

- [ ] Skills page loads inventory and paints three bands, sidebar counts, search, stats, rest-route toggle, SVG overlay, sheet root.
- [ ] No origin/failed copy. English labels for Depends on / Used by / Search skills / Top rated / Routes visible.
- [ ] HTTP test: `/` is not the old placeholder “Skills map will appear here.”
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Interaction (hover, Bézier geometry) is specified by the prototype JS; unit coverage stays on the model. HTTP asserts landmarks and copy.
- Vote persistence is in the page script (`harness_studio_votes_v1`).

## Comments

- 2026-12-20: Implemented.
