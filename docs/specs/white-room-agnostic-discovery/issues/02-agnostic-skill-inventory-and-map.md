Status: ready-for-agent
Category: enhancement
Spec: ../spec.md

## Objective

Discover skills at depth 1–3 with metadata-then-parent category, and render a dynamic one-band map.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#19, #43, #45, #52, #53, #54
- **Relevant Decisions:** depth cap; `category` not `phase`/`technology`; observed columns; uncategorized last; filter hides; casefold id; ignore `skillsLayout`; skip dot names.

## Scope & Target Modules

- `packages/white-room/tree/read-inventory.mjs` — skills walk only.
- `packages/white-room/src/inventory/read-inventory.test.ts`
- `packages/white-room/tree/skills-map-model.mjs`
- `packages/white-room/src/studio/skills-map-model.test.ts`
- `packages/white-room/tree/skills-map.js` and `packages/white-room/tree/index.html`
- Do not change rules/docs inventory or their pages except if they would crash on missing `phase` (they should not read skills grouping).
- Do not implement category icons.

## Acceptance Criteria

- [ ] Depth 1 without frontmatter category → `category: "uncategorized"`; skill folder name is not the category.
- [ ] Depth 2 uses the parent of the skill folder; depth 3 uses the immediate parent, not the first segment.
- [ ] Frontmatter `category` overrides the directory; depth 4 and `SKILL.md` in the skills root are omitted.
- [ ] Names starting with `.` are skipped; `skillsLayout` does not change results.
- [ ] Inventory skills have `category` and do not have `phase` or `technology`.
- [ ] Map columns equal observed category ids; `uncategorized` last; no empty canonical phases or stack band.
- [ ] `Config` and `config` share a column; filter hides other columns; clicking the active sidebar item clears the filter.
- [ ] Search, edges, sheet, and ratings still work against `category`.
- [ ] Automated tests pass.

## Implementation & Testing Notes

- Replace PHASE_IDS / TRANSVERSAL_IDS / STACK_PHASE in the map model.
- Grid: one auto-fill container, not three band grids.
- Prior art: `read-inventory.test.ts` skill fixtures; `skills-map-model.test.ts`.
