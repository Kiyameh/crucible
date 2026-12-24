Status: draft

## Problem Statement

Category identity now lives in memory (`categories.json`, skill `categoryId`), but the Skills map still has no way to create columns, delete them, or assign skills. Folder/frontmatter grouping is gone, so a fresh install is one `uncategorized` column until something calls the API. Owners need a map-native manage mode, not a settings form.

This spec requires `white-room-memory-categories` (catalog HTTP + map join). Stitch’s Add category screen is a layout hint only (tokens, English copy, and chrome follow White Room).

## Solution

A **Manage categories** control next to Top rated toggles manage mode. In that mode dependency edges hide, cards show a slight motion cue, catalog columns show a trash control, and an **Add category** panel animates in as the first grid cell (clipped under the page header until opened, then it pushes the rest of the grid). The panel has **X Cancel**, a copyable agent prompt, ghost suggested categories with **Add**, and a last ghost with an editable title. Drag-and-drop uses pointer capture (not HTML5 `draggable`): drop on a catalog column `setCategory`s; drop on `uncategorized` `clearCategory`s. `uncategorized` has no trash. Clicking a skill does not open the sheet while manage mode is on.

## User Stories

1. As a project owner, I want **Manage categories** beside Top rated, so that grouping tools sit with the other map toggles.
2. As a project owner, I want that button to enter manage mode (`aria-pressed`), so that create, delete, and assign share one mode.
3. As a project owner, I want **X Cancel** on the Add panel to exit manage mode, so that I can leave without a second header control.
4. As a project owner, I want clicking Manage again to exit if already pressed, so that the toggle is reversible from the header.
5. As a project owner, I want dependency edges hidden in manage mode, so that lines do not sit on top of drag targets.
6. As a project owner, I want skill cards to move slightly in manage mode, so that they read as pickup-able.
7. As a project owner, I want the Add category panel to match a real category column’s footprint, so that it belongs on the grid.
8. As a project owner, I want that panel clipped under the sticky page header until manage mode, so that it is not a permanent empty column.
9. As a project owner, I want opening manage mode to animate the panel down (~250ms) and push other columns, so that the mode change is spatial, not a pop-in.
10. As a project owner, I want exiting manage mode to reverse that animation, so that Cancel feels like putting the tray away.
11. As a project owner, I want the panel title **Add category** and **Cancel**, so that Studio copy stays English.
12. As a project owner, I want a copyable **Ask your agent to categorize your skills** block, so that I can paste a brief into an agent.
13. As a project owner, I want that brief to list the active source’s skill paths and current category labels, so that the agent has enough context.
14. As a project owner, I want Copy on that block to put the brief on the clipboard, so that I do not select the textarea by hand.
15. As a project owner, I do not want White Room to call an LLM, so that categorize-via-agent stays out of process.
16. As a project owner, I want a row of ghost suggested categories, so that I can add common columns in one click.
17. As a project owner, I want suggestions that already exist in this project’s catalog (trim, case-insensitive) omitted, so that I cannot Add a duplicate.
18. As a project owner, I want each ghost **Add** to `createCategory` with that label and no skill assignment, so that the real column appears empty until I drop skills.
19. As a project owner, I want the last ghost’s title editable, so that I can name a custom category.
20. As a project owner, I want Add on the custom ghost to `createCategory` with the trimmed title, so that invented names use the same API as suggestions.
21. As a project owner, I want empty or duplicate custom titles refused in the UI (no PATCH), so that I do not hit 400/409 by surprise.
22. As a project owner, I want catalog columns in manage mode to show a trash icon, so that I can delete a category from the map.
23. As a project owner, I want delete to `deleteCategory` (skills of that project become `categoryId` null), so that skills land in uncategorized.
24. As a project owner, I do not want trash on `uncategorized`, so that I cannot delete the fallback column.
25. As a project owner, I want to drag a skill onto another catalog column to `setCategory`, so that assignment is spatial.
26. As a project owner, I want to drag a skill onto uncategorized to `clearCategory`, so that unassign matches drop.
27. As a project owner, I do not want HTML5 `draggable`, so that click/sheet and the SVG layer do not fight the gesture.
28. As a project owner, I want a pointer drag with a ~6px threshold, so that a small move is not a drop.
29. As a project owner, I want dropping on the Add panel or outside a column to cancel, so that a missed drop does not assign.
30. As a project owner, I do not want the skill sheet on card click in manage mode, so that drag and inspect do not share the same gesture.
31. As a project owner, I want the sheet to work again after Cancel, so that inspect returns with the rest of the map.
32. As a project owner, I want a failed create/delete/set PATCH visible, so that a 409 is not a missing column.
33. As a project owner, I want Top rated and search still usable in manage mode, so that I can find a skill to drop.
34. As a developer, I want suggested labels as a frozen list in the model, so that the set is tested without the DOM.
35. As a developer, I want the agent brief as a pure function of skills + category labels, so that copy text is snapshot-tested.
36. As a developer, I want HTML landmarks for Manage categories, the Add panel, and Cancel, so that `/` tests see the mode chrome.
37. As a project owner, I want Rules/Docs unchanged, so that this stays a Skills map mode.
38. As a project owner, I want no new npm drag library, so that the dashboard tree stays vanilla.

## Implementation Decisions

- Public seams: Skills map manage mode; existing `GET/PATCH /api/memory/categories` and skill `setCategory` / `clearCategory`. No new HTTP ops. No category editor in the skill sheet.
- Header: pill **Manage categories** next to Top rated (`aria-pressed` when manage mode). Copy English.
- Manage mode true: hide `#dependency-svg` (or do not paint edges). Skill cards get a small repeating translate (few pixels, CSS). Catalog column headers show trash. Skill card click does not open `#skill-tooltip`. Tooltip if open closes when entering manage mode.
- Add panel: first item in the categories grid, same `minmax(14rem,1fr)` column language as real category `article`s. Closed: translated/clipped under the page `header` so it does not occupy layout. Open: ~250ms easing (CSS `transition` on transform and/or grid margin), panel occupies the first cell and following columns wrap as today. Exit reverses. Prefer CSS; no View Transitions API required; no new packages.
- Panel chrome: title **Add category**; **Cancel** with X exits manage mode (same as unpressing Manage).
- Agent block: heading **Ask your agent to categorize your skills**; body from `categorizeBrief({ skills, categories })` — English instructions plus posix skill paths and current labels for the active project. Copy button writes `navigator.clipboard.writeText`.
- Suggested labels (display strings, frozen): `Concept`, `Development`, `Stack`, `Native`, `Design`, `Documentation`, `Planning`, `Rules`, `Distribution`, `Config`, `Validation`, `Tools`, `Domain`, `Performance`. Omit any whose trimmed lowercase equals an existing catalog `label` in the active project. Render as ghost columns (outline / lower emphasis, not the solid skill-card column). Each has **Add** → `createCategory { label }` then refresh catalog + map join.
- Last ghost: `contenteditable` or input for title; default placeholder **Custom**. **Add** uses trimmed value; empty or duplicate (same rule as catalog uniqueness) → no PATCH, inline invalid state.
- Trash: only columns with a catalog UUID. Confirm not required. `deleteCategory` then skills with that id join as uncategorized.
- Drag: `pointerdown` on a skill card in manage mode; after movement ≥ 6px, capture pointer, show a lightweight ghost under the cursor; `pointerup` hit-tests category `article`s. Catalog id → `setCategory`; uncategorized column → `clearCategory`; same column or miss → no PATCH. One in-flight assign. Ignore drop on the Add panel.
- `uncategorized` remains last among real columns; Add panel is before those columns, not a drop target and not last.
- Vanilla JS + existing Tailwind tokens (`primary`, `outline-variant`, rating unused here). Stitch HTML is not copied; match density to existing category `article` headers.

## Testing Decisions

- Model: suggestion list filtering vs existing labels; brief string contains each fixture path and label. Prior art: `skills-map-model.test.ts`.
- HTML: `/` has Manage categories and Add category/Cancel landmarks (may be present but inactive when mode off). Prior art: `serve.test.ts`.
- Do not pixel-test the 250ms motion or the wiggle. Do not require a browser DnD driver; optional unit test for “threshold not met ⇒ not a drag”. Serve tests do not click-drag.

## Out of Scope

- Keyboard reordering of skills (pointer is the v1 assign gesture).
- Writing `category` into `SKILL.md`. Seeding from folders.
- Sheet-level category picker. Tag/score chrome changes.
- Calling an agent or MCP from the dashboard.
- Matching Stitch string language or illustration.

## Further Notes

- Gesture split: inspect (sheet) in normal mode, assign (drag) in manage mode. Mixing both on the same click is what makes HTML5 drag feel broken on this map.
- Dropping onto a ghost suggestion is out of scope; the owner Adds the column first, then drops.
- Assumes `white-room-memory-categories` issue 03 already joins the map from `categoryId`.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: manage mode toggle; CSS slide-in Add panel; curated ghosts + custom; copyable brief; pointer DnD; trash → uncategorized; no sheet click in mode; no new deps.
