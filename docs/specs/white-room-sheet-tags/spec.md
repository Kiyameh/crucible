Status: draft

## Problem Statement

Skill tags exist on the memory API (`tagIds`, catalog) but the skill sheet has no way to see or change them. Owners would have to PATCH by hand. A later global tag manager is out of scope; assignment belongs next to the skill they are labeling.

This spec requires `white-room-memory-tags` and `white-room-sheet-scores` (tags sit above the score line). It does not implement URL search filtering.

## Solution

Above the score line, the skill sheet shows this skill’s assigned tags as chips in a wrapping flex row, plus a trailing **+ Add tag** chip. Clicking a tag chip splits it: left (neutral, magnifying glass) sets `?search=<label>` on the current URL; right (red, trash) `removeTag`. Only one chip is split at a time; clicking elsewhere on the sheet restores the chip. **+ Add tag** becomes an inline field: submit creates the catalog row if needed and `addTag`s this skill. Map cards do not show tags.

## User Stories

1. As a project owner, I want assigned tags as chips above scores, so that labels are visible when I open a skill.
2. As a project owner, I want chips in a wrapping flex row, so that many tags still fit the sheet width.
3. As a project owner, I want **+ Add tag** as the last chip, so that adding is in the same row.
4. As a project owner, I want chips to show catalog labels for this skill’s `tagIds`, so that I see names not UUIDs.
5. As a project owner, I want a dangling `tagId` omitted from the row, so that a missing catalog row does not render a blank chip.
6. As a project owner, I want clicking a whole chip to split it, so that search and delete are hidden until I commit to that tag.
7. As a project owner, I want the left half to set the current URL’s `search` query param to that label, so that a later map-search spec can read it.
8. As a project owner, I do not need the map to filter on that param in this spec, so that tags UI is not blocked on search.
9. As a project owner, I want the right half red with a trash icon to `removeTag` this skill, so that I unassign without deleting the catalog.
10. As a project owner, I want only one chip split at a time, so that the row does not become a stack of editors.
11. As a project owner, I want a click outside the split chip (on the sheet) to unsplit, so that I can cancel without a second button.
12. As a project owner, I want **+ Add tag** to turn into an inline text field, so that I can name a tag without a modal.
13. As a project owner, I want submitting a new label to `createTag` then `addTag`, so that the catalog grows when I invent a name.
14. As a project owner, I want submitting a label that already exists in this project (trim, case-insensitive) to only `addTag`, so that I do not get a 409 create.
15. As a project owner, I want empty submit to cancel the field and show **+ Add tag** again, so that I do not create blank tags.
16. As a project owner, I want a failed add/remove to show visible error on the sheet, so that a 409/404 is not a missing chip.
17. As a project owner, I want add/remove disabled while memory or tags catalog is loading, so that I cannot race mint.
18. As a project owner, I do not want a catalog browser of unassigned tags, so that this sheet is assignment-only.
19. As a project owner, I do not want trash to `deleteTag` the catalog, so that other skills keep that label.
20. As a project owner, I want closing the sheet to unsplit chips and cancel add, so that the next open is a quiet row.
21. As a project owner, I want English **+ Add tag**, so that Studio copy stays English.
22. As a developer, I want join of `tagIds` to catalog labels as a pure function, so that chip lists are tested without a browser.
23. As a developer, I want HTML landmarks for the chip row and add control, so that `/` tests can see the region.
24. As a project owner, I want Rules/Docs unchanged, so that tags stay a Skills sheet feature.
25. As a project owner, I want score states to keep working below the chip row, so that the two specs compose.

## Implementation Decisions

- Public seams: skill sheet tag row; existing `GET /api/memory/tags` and skill PATCH `addTag` / `removeTag` / `createTag` on `/api/memory/tags`. Fetch the catalog on Skills load / source switch if not already required by another spec; the sheet must have catalog records to label chips.
- Chip list: catalog rows whose `id` is in the selected skill’s `tagIds`, order = `tagIds` array order. Unknown ids skipped.
- Layout: flex wrap, gap from existing gutter tokens. **+ Add tag** is the last item, not a tag id.
- Split: click chip → that chip renders two controls. Left: `aria-label` search; `URLSearchParams` set `search` to the label (replace or pushState on the same path; keep other params). Do not call map `query` state in this spec. Right: destructive (`bg` / text on error/red token already used for danger if present, else a red utility consistent with rating-not-accent); `removeTag`. After successful remove, chip gone. Clicking another chip unsplits the first. Sheet click outside the split target unsplits. No confirm dialog.
- Add: click **+ Add tag** → input, focus. Enter or implicit submit: trim; empty → back to chip, no PATCH. Else if a catalog tag for the active project matches case-insensitive label, `addTag` that id (idempotent 200 ok). Else `createTag` then `addTag`. Escape or sheet close → cancel field. One in-flight add.
- Errors: visible on the sheet (same memory-error region or a tag-row status). Inventory and score line still render.
- Map cards: no tag chips. No Skills-map column for tags.
- Vanilla JS. Do not implement `?search=` consumption in `buildMapView` here.

## Testing Decisions

- Join helper: fixture `tagIds` + catalog → labels in order; skip unknown ids. Prior art: `memory-join.mjs` / `skills-map-model.test.ts`.
- HTML: chip row / add landmark present on `/`. Prior art: `serve.test.ts`.
- Do not assert live `history.pushState` in Node beyond a small helper that returns the next URL string. Do not implement map filter tests for `search`.

## Out of Scope

- Filtering the map from `?search=`. Tag catalog admin page. `deleteTag`. Category chips.
- Colors/icons on tags beyond split trash/search. `setTagIds`.

## Further Notes

- Search half is a URL contract for a future spec; shipping a no-op param is intentional.
- Compose under the score line from `white-room-sheet-scores`; if that spec is not landed, keep score chrome below the new row.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: assigned chips only; removeTag not deleteTag; inline create+add; split search param; one split; tags above scores.
