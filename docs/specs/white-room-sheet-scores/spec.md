Status: draft

## Problem Statement

The skill sheet always shows five hearts plus Confirm, Cancel, and Remove last. Rating takes several clicks and the pending machine is easy to abandon mid-sheet. Scores now persist through memory PATCH, but the chrome still looks like the old localStorage confirm flow.

This spec requires `white-room-memory-scores` (DTO `scores`, `appendScore`, `removeLastScore`). It does not add tags chrome.

## Solution

The skill sheet uses a single-line score control with three exclusive states: rest, rate, and saved. Rest shows the heart, mean to one decimal, vote count in parentheses, and an accent **I've used it!** Rate replaces that line with **Rate it:** and five hearts; choosing a heart PATCHes `appendScore` immediately. Success shows the same stats plus check **Saved** and a ghost **Undo** (`removeLastScore`). Closing the sheet or selecting another skill returns to rest and drops Undo. A failed PATCH shows an error where Saved would be for two seconds, then rest. Map cards keep mean · count only. Acknowledge stays below this line.

## User Stories

1. As a project owner, I want rest to show heart, mean (one decimal), and `(count)` on one line, so that I can read usage without opening hearts.
2. As a project owner, I want **I've used it!** on the right in the accent color, so that recording a use is the obvious action.
3. As a project owner, I want that button to enter rate, so that I do not vote by accident.
4. As a project owner, I want rate to show only **Rate it:** and five hearts, so that the rest chrome does not compete.
5. As a project owner, I want a heart click to write `appendScore` with that 1–5 value immediately, so that I do not Confirm.
6. As a project owner, I want a successful write to show Saved with a check and ghost Undo, so that I know it stuck and can reverse this vote.
7. As a project owner, I want Undo to `removeLastScore` and return to rest, so that a misclick on a heart is fixable without closing.
8. As a project owner, I want closing the sheet or picking another skill to return to rest, so that Undo is only for this opening.
9. As a project owner, I do not want Confirm, Cancel, or Remove last on the sheet, so that the old pending pair is gone.
10. As a project owner, I do not want hearts visible in rest, so that the line stays one row.
11. As a project owner, I want an unrated skill to show an em dash for mean and `(0)`, so that never-rated is obvious and the button still works.
12. As a project owner, I want mean formatting unchanged (`toFixed(1)`), so that the board and sheet agree.
13. As a project owner, I want a failed vote to show error text instead of Saved for two seconds, then rest, so that a 409/400 is not a silent no-op.
14. As a project owner, I want a failed vote to leave `scores` as they were, so that the mean does not lie.
15. As a project owner, I want I've used it! and hearts disabled while memory is loading or a score PATCH is in flight, so that I cannot double-append.
16. As a project owner, I want map cards to keep heart + mean · count, so that the grid does not grow this state machine.
17. As a project owner, I want Acknowledge to stay on the sheet when the skill is stale, so that version handshake is not removed.
18. As a project owner, I want English copy **I've used it!**, **Rate it:**, **Saved**, **Undo**, so that Studio language stays English.
19. As a project owner, I want the rest heart and mean on the rating accent, so that scores stay the rating token.
20. As a project owner, I want Undo as a ghost (outline, no fill), so that it is weaker than I've used it!
21. As a developer, I want rest / rate / saved as a small pure helper, so that transitions are tested without a browser.
22. As a developer, I want HTTP landmarks for the new buttons and no leftover Confirm/Cancel/Remove last ids, so that serve HTML tests match the sheet.
23. As a project owner, I want Rules and Docs sheets unchanged, so that this is Skills-only.
24. As a project owner, I want header average and Top rated still derived from memory `scores`, so that only sheet chrome changes.
25. As a project owner, I want Saved to use the mean/count after the successful append, so that the line matches disk.

## Implementation Decisions

- Public seams: skill sheet score region + existing `scoreFor` / memory join. No new HTTP ops. Inventory unchanged.
- States (exclusive): `rest` | `rate` | `saved` | `error`. `error` is not durable: after 2000ms → `rest`. Close, `hidden` sheet, or `selectedPath` change → `rest` without PATCH.
- Rest: rating heart icon, `formatMean(mean)`, `(count)`, button **I've used it!** (`text-on-primary` / `bg-primary` accent, same filled pill family as Acknowledge). Click → `rate` if a non-orphan memory record exists and memory is not loading.
- Rate: hide rest stats and button. Label **Rate it:** plus five hearts (1–5). Click heart `n` → one in-flight `PATCH { id, op: "appendScore", value: n }`. Ignore further heart clicks until settle.
- Success → `saved`: stats as rest (from updated DTO), check icon + **Saved**, ghost **Undo**. Undo → `removeLastScore`; success → `rest` with popped list; failure → `error` then `rest` (list unchanged).
- PATCH failure from rate: `error` copy from HTTP body or `Memory failed`, then `rest` after 2000ms. Do not enter `saved`.
- Orphan or missing memory record: I've used it! disabled; do not enter `rate`.
- Remove Confirm, Cancel, Remove last, always-visible star row, and vote-feedback pending copy from the sheet.
- Map cards, sort, header mean-of-means: unchanged (still `scoreFor` on memory scores).
- Acknowledge and `tt-memory-error` for memory GET stay. Score PATCH errors use the score line (`error` state), not a second banner, during the two-second flash.
- Vanilla JS. Timeout 2000ms is a named constant.

This spec **supersedes** the client Confirm/Cancel/Remove last clause in `white-room-memory-scores` and the sheet pending machine in `crucible-studio-skill-ratings`. Persistence ops stay those of the scores HTTP spec.

## Testing Decisions

- Pure helper: given `rest` + start → `rate`; `rate` + success → `saved`; `saved` + close → `rest`; `rate` + fail → `error`; after error duration → `rest`. Prior art: `skills-map-model.test.ts`.
- HTML: `/` includes I've used it!, Rate it:, Saved, Undo (or landmark ids). Does not include `tt-confirm-btn`, `tt-cancel-btn`, `tt-remove-last-btn`. Prior art: `serve.test.ts` sheet landmarks.
- Do not pixel-test hearts. Do not drive the 2000ms timer in serve tests (unit-test the transition table).

## Out of Scope

- Tags row. Category editor. Changing `appendScore` / `removeLastScore` semantics.
- Editing non-last scores. Showing the full score list.
- Reading `?search=` or other query params.

## Further Notes

- Undo in `saved` is the inverse of the just-appended value only because scores are append-only and Undo is offered once per successful append before rest. Closing the sheet is the commit boundary.
- Assumption: `white-room-memory-scores` issue 03 may still mention Confirm; implementers of this spec replace that chrome even if that issue landed first.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: three-line states on the sheet; immediate PATCH; Undo until close; 2s error; cards unchanged; Acknowledge kept.
