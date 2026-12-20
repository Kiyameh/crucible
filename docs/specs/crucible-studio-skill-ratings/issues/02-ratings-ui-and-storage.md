Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Persist append-only ratings in `harness_studio_votes_v2`, migrate v1 on read, and confirm add / remove-last on the skill sheet.

## Context & Spec Reference

- **Satisfies User Stories:** #3–#12, #17–#20, #22, #24, #25
- **Relevant Decisions:** pending Confirm/Cancel on the sheet; exclusive add vs remove-last; v2 write, v1 left in place; English copy; idle vs pending star fill.

## Scope & Target Modules

- `template/.crucible/skills-map.js`
- `template/.crucible/index.html`
- `cli/src/studio/serve.test.ts` Skills page landmarks
- Do not change Rules or Docs interiors.

## Acceptance Criteria

- [x] `/` HTML includes Confirm, Cancel, Remove last (and ratings copy).
- [x] Page reads v2, else imports v1; writes only v2.
- [x] Star click is pending until Confirm; Cancel / close / other skill discards pending.
- [x] Remove last is pending until Confirm; disabled when count is 0.
- [x] Cards and sheet show one-decimal mean and count; unrated is a dash.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Unit coverage stays on the model. HTTP asserts landmarks, not localStorage.
- Pending machine is page-script only.

## Comments

- 2026-12-21: Implemented.
