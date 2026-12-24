Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Stop deriving skill `category` from disk, omit it from inventory, and join the map from the category catalog plus `categoryId`.

## Context & Spec Reference

- **Satisfies User Stories:** #17, #18, #24–#28, #30, #35, #36
- **Relevant Decisions:** no frontmatter/folder grouping; no seed; `null`/unknown id → `uncategorized` last; icons from label; fetch catalog with skill memory; no editor.

## Scope & Target Modules

- `packages/white-room/tree/read-inventory.mjs`
- `packages/white-room/src/inventory/read-inventory.test.ts`
- `packages/white-room/tree/skills-map-model.mjs`
- `packages/white-room/tree/skills-map.js`
- `packages/white-room/src/studio/skills-map-model.test.ts`
- `packages/white-room/src/studio/serve.test.ts` if inventory JSON shape is asserted
- Depends on issue 02.
- Do not add category create/assign controls. Do not write `SKILL.md`.

## Acceptance Criteria

- [x] Inventory skill objects have no `category` property; frontmatter `category` and parent folders do not affect inventory.
- [x] Inventory tests no longer expect folder or metadata category strings.
- [x] Skills page GETs `/api/memory/categories` on load and source switch (with inventory and skill memory).
- [x] Map columns, sidebar, filter, search, and sheet category text use joined catalog labels; `null` or unknown `categoryId` → `uncategorized` last.
- [x] `iconForCategory` still uses the label slug.
- [x] Catalog/memory failure leaves the map visible (uncategorized) with visible error chrome.
- [x] No category editor landmarks required in HTML.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: memory join + `skills-map-model.test.ts` column fixtures. Pass category label into `buildMapView` from joined records, not from inventory.
- Agnostic-discovery issue 02 disk-category criteria are superseded for this ticket.

## Comments

- 2026-12-24: Sliced from spec. Discovery + map join; editor deferred.
- 2026-12-24: Implemented. Inventory omits `category`; map joins catalog labels; no editor chrome.
