Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Render the Docs viewer from inventory and `/api/file` with preview, expand modal, and English Stitch chrome extras.

## Context & Spec Reference

- **Satisfies User Stories:** #13–#17, #19
- **Relevant Decisions:** `/api/file` bodies; no owner; native dialog; English copy.

## Scope & Target Modules

- `template/.crucible/docs.html`
- `template/.crucible/docs-viewer.js`
- `cli/src/studio/serve.test.ts` Docs page assertions
- Optional icon under `template/.crucible/icons/`
- Do not change Skills or Rules interiors.

## Acceptance Criteria

- [x] `/docs.html` paints directories rail, View all, search, stats, glossary/list, preview, Expand, dialog.
- [x] Placeholder “Docs viewer will appear here.” is gone.
- [x] No project `<select>`. English Search docs / Expand / View all.
- [x] HTTP test asserts those landmarks.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Fetch inventory then file bodies. Modal is a `<dialog>`. Unit coverage stays on the model.

## Comments

- 2026-12-20: Implemented.
