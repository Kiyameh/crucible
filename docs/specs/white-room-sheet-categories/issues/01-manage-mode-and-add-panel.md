Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Add Manage categories mode: hide edges, wiggle cards, slide in the Add category panel, and Cancel/unpress to exit.

## Context & Spec Reference

- **Satisfies User Stories:** #1–#11, #30, #31, #33, #36–#38
- **Relevant Decisions:** header pill; ~250ms CSS; panel first grid cell clipped under page header; no sheet on card click in mode; no new libraries.

## Scope & Target Modules

- `packages/white-room/tree/index.html`
- `packages/white-room/tree/skills-map.js`
- `packages/white-room/src/studio/serve.test.ts` landmarks
- Do not wire create/delete/DnD PATCH in this ticket (panel can be chrome-only).
- Do not change Rules/Docs.

## Acceptance Criteria

- [x] **Manage categories** sits beside Top rated and sets `aria-pressed` in manage mode.
- [x] Entering mode hides dependency edges, applies a slight card motion cue, and closes an open skill sheet.
- [x] Card click does not open the sheet in manage mode; after Cancel, click opens the sheet again.
- [x] Add category panel is the first grid column, titled **Add category**, with **Cancel**; opening animates it into layout (~250ms) pushing other columns.
- [x] Cancel and toggling Manage off exit mode and reverse the panel.
- [x] Top rated and search still function in manage mode.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: `sort-rating-btn` pill. Prefer CSS transition over JS keyframes for the panel.
- Landmarks: `manage-categories-btn`, `add-category-panel`, `add-category-cancel-btn` (ids may vary; serve test matches whatever is in HTML).

## Comments

- 2026-12-24: Sliced from spec. Mode + motion only.
- 2026-12-24: Implemented. Sticky header clip + 0fr→minmax first track; no sheet click in mode.
