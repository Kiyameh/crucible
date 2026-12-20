Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Teach the Skills map model to treat votes as append-only 1–5 lists: mean, count, header mean-of-means, and Top rated order.

## Context & Spec Reference

- **Satisfies User Stories:** #1, #2, #13–#16, #21, #23, #26, #27
- **Relevant Decisions:** `path → number[]` (legacy number coerced); invalid dropped; header = mean of installed skills’ means; sort mean ↓, count ↓, unrated last, path.

## Scope & Target Modules

- `template/.crucible/skills-map-model.mjs`
- `cli/src/studio/skills-map-model.test.ts`
- Do not change HTML, localStorage, or the page script in this ticket.

## Acceptance Criteria

- [x] Arrays of 1–5 drive per-skill mean and count; empty or missing list is unrated (`mean` null, count 0).
- [x] A legacy single number at a path counts as a one-element list.
- [x] Header `avgRating` is the mean of per-skill means for installed skills with count > 0, else null.
- [x] Top rated: higher mean first, then higher count, unrated last, path tie-break.
- [x] Non-integers and values outside 1–5 are ignored.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Extend the existing vote tests; keep grouping/search/edge tests passing with `votes: {}`.
- Prior art: `cli/src/studio/skills-map-model.test.ts`.

## Comments

- 2026-12-21: Implemented.
