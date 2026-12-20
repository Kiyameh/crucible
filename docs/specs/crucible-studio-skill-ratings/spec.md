Status: draft

## Problem Statement

A project owner rates a skill once and that integer is overwritten on the next click. Repeated use of the same skill cannot build a history, so “better / worse” over a project’s life is invisible.

## Solution

Each 1–5 rating **appends**. The Skills sheet confirms before write, and can drop only the last rating. Cards, sheet, sort, and header use the running mean and the count. Storage stays in this browser.

## User Stories

1. As a project owner, I want each confirmed rating to add to that skill’s list, so that reuse is recorded instead of overwritten.
2. As a project owner, I want ratings still 1–5, so that the scale I already know does not change.
3. As a project owner, I want to pick a star and then Confirm, so that a last-second change of mind does not write.
4. As a project owner, I want Cancel to drop the pending star, so that nothing is stored.
5. As a project owner, I want Confirm and Cancel on the skill sheet, so that I am not buried under a second overlay.
6. As a project owner, I want Remove last on the sheet, so that a mistaken newest rating can be undone.
7. As a project owner, I do not want to delete older ratings, so that history stays cheap to operate.
8. As a project owner, I want Remove last to use the same Confirm / Cancel pair, so that delete is as guarded as add.
9. As a project owner, I want add-pending and remove-pending to be exclusive, so that I confirm one intent at a time.
10. As a project owner, I want closing the sheet or selecting another skill to discard pending, so that only Confirm persists.
11. As a project owner, I want the card to show mean and rating count, so that the board is glanceable.
12. As a project owner, I want the sheet to show mean and rating count, so that I see the same numbers before I rate.
13. As a project owner, I want an unrated skill to show a dash, not zero, so that “never rated” is distinct from a real 0-scale (which does not exist).
14. As a project owner, I want mean formatted to one decimal, so that close skills are comparable.
15. As a project owner, I want header average to be the mean of per-skill means (installed skills with at least one rating), so that a heavily used skill does not dominate the board number.
16. As a project owner, I want Top rated to sort by mean descending, then count descending, unrated last, then path, so that two equal means break toward more evidence.
17. As a project owner, I want idle stars filled to `Math.round(mean)` and pending stars filled to the chosen integer, so that I preview the rating I am about to confirm.
18. As a project owner, I want ratings stored under `harness_studio_votes_v2` as path → list of 1–5 integers, so that append is the native shape.
19. As a project owner, I want a missing v2 store to import v1 (`path → number` becomes `[number]`) and later writes to go to v2 without deleting v1, so that old votes survive a reload.
20. As a project owner, I want this to stay in localStorage on this origin, so that there is still no ratings backend.
21. As a project owner, I want an empty list after removing the last rating to behave as unrated, so that Top rated and dashes stay consistent.
22. As a project owner, I want English Confirm, Cancel, Remove last, and `N ratings` copy, so that Studio language stays consistent.
23. As a developer, I want grouping, mean, count, sort, and header average as pure functions over a vote map, so that they are tested without a browser.
24. As a developer, I want HTTP tests on `/` to see Confirm, Cancel, and Remove last, so that the sheet contract stays loadable.
25. As a project owner, I do not want Rules or Docs interiors changed, so that this stays a Skills-map vote change.
26. As a project owner, I want consecutive identical ratings allowed, so that many uses at the same score still count.
27. As a project owner, I want invalid stored entries ignored, so that a corrupt list cannot crash the map.

## Implementation Decisions

- Public seams: (1) map-view functions over inventory skills plus a vote map of `path → number[]` (legacy `path → number` coerced to a one-element list); (2) HTTP GET of `/` for sheet rating landmarks. Tests do not drive localStorage in a browser.
- A rating is an integer 1–5. On load, drop values that are not that. Order is insertion order. No timestamps, no author.
- Append happens only on Confirm while add-pending. Remove last pops the last integer only on Confirm while remove-pending. Cancel, sheet close, and selecting another skill clear pending without write.
- One pending intent: choosing a star cancels remove-pending; Remove last cancels add-pending. Confirm / Cancel sit on the existing sheet.
- Per skill: `count` = length of valid list; `mean` = arithmetic mean or null if count is 0; `fill` idle = `Math.round(mean)` or 0; pending fill = chosen 1–5.
- Display: mean with one fraction digit (`toFixed(1)`); count as integer; unrated mean is an em dash; count copy `N ratings` (hidden or empty when unrated on the sheet’s secondary line if it would read “0 ratings”).
- Header `avgRating`: mean of the means of **installed** skills with count > 0; null / dash if none.
- Top rated: mean desc, then count desc, unrated after rated, then path.
- Storage key `harness_studio_votes_v2`. If absent, read `harness_studio_votes_v1` into memory. Persist only v2 on the next successful Confirm or Remove last. Leave v1 in place.
- English chrome: Confirm, Cancel, Remove last, `N ratings`. Remove last disabled/inert when count is 0.
- Vanilla JS. Model importable from Node tests and the page script. No disk writes. No backend.

## Testing Decisions

- Map model: fixture skills plus vote maps as arrays (and one legacy number). Assert mean-of-means, count, unrated vs empty list, sort (mean, then count, unrated last), invalid entries ignored. Prior art: `skills-map-model.test.ts`.
- HTTP: `/` still Skills chrome; assert Confirm, Cancel, Remove last, `N ratings` (or equivalent landmark ids). Do not spawn a TTY. Prior art: `serve.test.ts`.
- Do not assert pending-state machine in Node; that lives in the page script. Do not pixel-test stars.

## Out of Scope

- Editing or deleting non-last ratings. Sync, accounts, or a ratings API.
- Rules / Docs interiors. Changing inventory or `/api/file`.
- Showing a full rating history list.

## Further Notes

- Replaces the overwrite vote contract in the Skills map spec (`path → 1–5`, “changing a vote overwrites”). Map grouping, edges, and chrome are unchanged.
- Header mean-of-means is a board health number, not a global `ratingSum`.
- Pending state is UI-only; the model always sees committed lists.
