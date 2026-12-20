Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Ship pure functions that turn inventory skills plus local votes into bands, search, sort, dim flags, edges, and stats.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#10, #14, #19–#22, #30, #32
- **Relevant Decisions:** map-model seam; three bands; search fields; vote path key; no global ratingSum.

## Scope & Target Modules

- `template/.crucible/skills-map-model.mjs`
- `cli/src/studio/skills-map-model.test.ts`
- Do not change HTML, serve, or localStorage in this ticket.

## Acceptance Criteria

- [ ] Phases, transversal, and stack-by-technology columns match fixture skills.
- [ ] Unknown phase and unknown technology appear at the end of their band.
- [ ] Search matches name, description, phase, and technology; empty columns remain.
- [ ] Category filter sets dim on non-matching columns, including `stack` vs a technology.
- [ ] Edges exist only for installed dependency names; missing names omitted.
- [ ] Stats: skill count, dep-name count (all declared deps), average of votes or null.
- [ ] Top-rated order: higher local vote first, unvoted last, path tie-break.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Public seam: exported functions. Input is plain skill objects (`name`, `description`, `phase`, `technology`, `dependencies`, `path`) plus a votes map keyed by path.
- Temp fixtures in the test file. `node:assert/strict`. Do not import the offer catalog.

## Comments

- 2026-12-20: Implemented.
