Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Inventory all docs markdown as a flat list and replace the Docs UI with first-level nav plus a selectable tree.

## Context & Spec Reference

- **Satisfies User Stories:** #30–#42, #43, #45, #54
- **Relevant Decisions:** `docs: InventoryDoc[]`; sidebar = first segments with markdown; tree; preview/expand; title heading-or-basename; no glossary/specs/adr/`Status:`/terms; skip non-md and dot names.

## Scope & Target Modules

- `packages/white-room/tree/read-inventory.mjs` — docs walk.
- `packages/white-room/src/inventory/read-inventory.test.ts`
- `packages/white-room/tree/docs-viewer-model.mjs`
- `packages/white-room/src/studio/docs-viewer-model.test.ts`
- `packages/white-room/tree/docs-viewer.js` and `packages/white-room/tree/docs.html`
- Do not change skills/rules except consumers of `inventory.docs` shape.
- Do not keep `parseGlossaryTerms` as a required viewer path (delete or stop calling).

## Acceptance Criteria

- [ ] Inventory `docs` is an array of `{ path, updated? }` for `.md` files only; no glossary/specs/context/adr object.
- [ ] Nested markdown is included; `.svg` is not; a first-level folder with no `.md` descendants is absent from the sidebar.
- [ ] `_inbox` with markdown is included; names starting with `.` are not.
- [ ] Sidebar lists first-level files and folders that have markdown; folder filter shows that subtree; a first-level `.md` selects that file.
- [ ] View all shows the full tree; selecting a node previews via `/api/file`; Expand still opens the modal.
- [ ] Preview title is the first ATX heading or basename; stats count documents only (no terms).
- [ ] Search matches path and basename.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Tree listing titles may use basename; after fetch, the preview header uses heading-or-basename.
- Copy on `docs.html` must not name glossary/specs/context/ADRs.
- Prior art: `read-inventory.test.ts` docs test; `docs-viewer-model.test.ts`; `docs-viewer.js` preview/modal.
