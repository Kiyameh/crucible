Status: draft

## Problem Statement

The Rules route is a placeholder. A project owner cannot inspect installed `.cursor/rules` files: invocation mode, globs, internal headings, or the real markdown body.

## Solution

Replace the Rules placeholder with the Stitch rules viewer interaction, fed by inventory JSON. Shared chrome stays. Skills and Docs are unchanged. The inspector shows the installed `.mdc`/`.md` body, not invented section copy.

## User Stories

1. As a project owner, I want Rules to list inventory rule files, so that the viewer matches disk, not the mock project graphs.
2. As a project owner, I want the four canonical files listed as base when they exist (`clean-code.mdc`, `clean-workflow.mdc`, `project-context.mdc`, `style-context.mdc`), so that harness defaults read first.
3. As a project owner, I want every other rule file listed as additional after the base set, so that project extras are visible without pretending they are canonical.
4. As a project owner, I want missing canonical files omitted, so that empty base cards are not invented.
5. As a project owner, I want each card to show filename, invocation badge, glob line, heading chips, and a short summary from the file, so that I can scan without opening disk.
6. As a project owner, I want invocation badges Auto-invoked / Glob pattern / Manual from inventory scope, so that alwaysApply versus globs versus unscoped is honest.
7. As a project owner, I want a sidebar file list in the same order, with a heading count, so that I can jump to a file without scrolling the cards.
8. As a project owner, I want an invocation-mode legend, so that the three colors stay readable.
9. As a project owner, I want search on filename, glob, headings, and body, so that I can find a clause without knowing the filename.
10. As a project owner, I want an Auto-invoked only chip, so that I can hide glob and manual files in the card list.
11. As a project owner, I want sidebar, stats, and inspector to stay on the full set while cards filter, so that orientation does not collapse when searching.
12. As a project owner, I want stats for file count, heading count, and auto-invoked count over all installed rules, so that glanceable numbers ignore the filter.
13. As a project owner, I want selecting a card or sidebar row to fill the inspector, so that glob, invocation label, TOC, and body stay in one place.
14. As a project owner, I want the inspector body to come from the inventory file text after frontmatter, split by markdown headings, so that I read the real rule.
15. As a project owner, I want TOC and card heading chips to scroll and highlight that section in the inspector, so that titles are navigable.
16. As a project owner, I want empty glob shown as an em dash, so that always-on and manual files do not fake a pattern.
17. As a project owner, I want updated dates omitted unless inventory already has them, so that mock dates are not invented.
18. As a project owner, I want English chrome and viewer copy, so that the product language stays consistent.
19. As a project owner, I do not want a project selector, so that one server is one target.
20. As a developer, I want the list/filter/stats/section-split as pure functions, so that they are tested without a browser.
21. As a developer, I want HTTP tests on `/rules.html`, so that chrome and viewer landmarks stay loadable.
22. As a project owner, I want an empty rules tree to show empty lists and zero stats, so that a missing `.cursor/rules` is not an error.
23. As a project owner, I want a no-matches message when filters hide every card, so that an empty grid is explained.

## Implementation Decisions

- Public seams: (1) pure viewer-model functions over inventory rule objects; (2) HTTP GET of shipped `/rules.html` and static assets. Tests do not drive scrollIntoView in a browser.
- Data source is GET `/api/inventory` `rules`. No mock `RULE_PROJECTS`. No disk writes. No extra `/api/file` fetch for the body (inventory already includes it).
- Canonical base filenames, in order: `clean-code.mdc`, `clean-workflow.mdc`, `project-context.mdc`, `style-context.mdc`. Kind is `base` only for those exact names when present; all other `.mdc`/`.md` files are `additional`, sorted by filename after the base block.
- Scope mapping: inventory `always` → Auto-invoked / `alwaysApply: true`; `glob` → Glob pattern / joined globs; `unscoped` → Manual / em dash glob. Badge colors follow the prototype (primary / secondary / outline).
- Summary is the first non-heading paragraph of markdown after frontmatter, trimmed; if none, the first heading; if none, empty.
- Sections: strip YAML frontmatter, then split remaining markdown on ATX headings (`#`–`######`). Each section has `id` (stable slug from title + index), `title`, and `body` (markdown after that heading until the next). A leading preface before the first heading is one untitled section only if it has text.
- Search: case-insensitive includes on filename, joined globs, each heading, summary, and full body. Auto-invoked only keeps `scope === "always"`. Card list uses the intersection; sidebar lists every installed rule in display order.
- Stats: `fileCount` = installed rules; `sectionCount` = sum of heading counts (inventory `headings.length`); `autoCount` = rules with `scope === "always"`. Filters do not change stats.
- Selection: first installed rule by default. Card or sidebar click changes selection. TOC/chip click sets the active section id. Inspector always resolves from the full set (may show a rule hidden from filtered cards). If the full set is empty, inspector stays empty.
- Chrome: existing Stitch sidebar brand, host, project, English Skills/Rules/Docs. Rules page adds a files rail and invocation legend under nav. No `<select>`. Skills map and Docs placeholder stay as they are.
- English labels: Rules, Rule files, Project rules, Search rules or globs, Auto-invoked only, files, sections, auto-invoked, Auto-invoked (always), Glob pattern, Manual, Internal titles, Glob pattern, Auto-invoke, additional, No rule files match the current filters.
- Caption under the card list: `{n} base + additional project rules` where `n` is how many canonical files exist (0–4), not a hardcoded 4 when some are missing.
- Vanilla JS. Model module importable from Node tests and the page script. Tabler `bolt` icon shipped for the auto chip.

## Testing Decisions

- Model: fixture with the four canonical names, one extra `.mdc`, always/glob/unscoped, a missing canonical, headings in body, a search hit in glob vs body. Assert display order, kind, filter, stats, section split, summary, em dash glob.
- HTTP: fetch shipped `/rules.html`. Assert sidebar chrome, English nav, no project select, landmarks (search, auto chip, cards container, inspector, svg bolt optional), placeholder copy gone. Do not require Skills/Docs interiors to change.
- Do not spawn a TTY. Prior art: skills-map-model tests and studio serve tests.

## Out of Scope

- Editing rules on disk.
- Skills map and Docs interiors.
- Invented `updated` timestamps or mock summaries.
- Pixel-perfect screenshot tests.
- Changing inventory parsing or install CLI behavior.

## Further Notes

- Stitch HTML is Spanish and uses mock `sections[]` plus a project `<select>`. This spec follows phase-05 English chrome and the phase-06 prompt: real body, no selector.
- Prototype inspector restyles section blocks instead of scrolling a single article; v1 may scroll-highlight the matching section element (`id` on the section root).
- Inventory `body` includes frontmatter; the viewer strips it for display only.
