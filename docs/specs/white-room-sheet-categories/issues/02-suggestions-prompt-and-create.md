Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Fill the Add category panel with a copyable agent brief, ghost suggestions, custom title, and `createCategory`.

## Context & Spec Reference

- **Satisfies User Stories:** #12–#21, #32, #34, #35
- **Relevant Decisions:** frozen English suggestion list; omit existing labels; Add creates empty column; custom empty/duplicate stays client-side; no LLM.

## Scope & Target Modules

- `packages/white-room/tree/skills-map-model.mjs` (suggestion filter + `categorizeBrief`)
- `packages/white-room/src/studio/skills-map-model.test.ts`
- `packages/white-room/tree/skills-map.js`
- Depends on issue 01 panel and `white-room-memory-categories` HTTP.
- Do not add trash or DnD in this ticket.

## Acceptance Criteria

- [x] Brief lists active-source skill paths and current category labels; Copy writes it to the clipboard.
- [x] Ghosts use the spec’s frozen labels minus catalog matches (case-insensitive).
- [x] Ghost **Add** PATCHes `createCategory` and the new column appears in the real grid.
- [x] Last ghost has an editable title; **Add** creates with that trim; empty or duplicate does not PATCH.
- [x] Failed create shows visible error; catalog unchanged.
- [x] Suggestion/brief helpers tested in Node.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Suggestion labels: `Concept`, `Development`, `Stack`, `Native`, `Design`, `Documentation`, `Planning`, `Rules`, `Distribution`, `Config`, `Validation`, `Tools`, `Domain`, `Performance`.
- Clipboard: `navigator.clipboard.writeText`; tests do not need to mock it if the brief function is the seam.

## Comments

- 2026-12-24: Sliced from spec. Create path only.
- 2026-12-24: Implemented. Empty catalog columns join the map; custom empty/duplicate stays client-side.
