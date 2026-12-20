Status: draft

## Problem Statement

The Skills route is a placeholder. A project owner cannot see installed skills as a map: phases versus always-on categories, stack by technology, dependency edges, or a local rating.

## Solution

Replace the Skills placeholder with the Stitch skills dashboard interaction, fed by inventory JSON. Shared chrome becomes the Stitch sidebar shell (English) on all three routes. Rules and Docs mains stay placeholders. Votes live in localStorage only.

## User Stories

1. As a project owner, I want Skills to show inventory skills, so that the map matches disk, not the mock graph.
2. As a project owner, I want phase skills in a phases band, so that concept through distribution read as workflow.
3. As a project owner, I want config, documentation, tools, and core in a transversal band, so that always-on skills stay separate.
4. As a project owner, I want stack skills in a third band grouped by technology, so that stack is visible and not mixed into concept.
5. As a project owner, I want unknown phases or technologies as extra columns at the end of their band, so that inventory is not truncated.
6. As a project owner, I want empty columns still drawn, so that the grid shape stays stable.
7. As a project owner, I want a sidebar of categories with counts, including stack and each technology, so that I can filter.
8. As a project owner, I want a category filter to dim other columns, not hide them, so that I keep orientation.
9. As a project owner, I want “View all” to clear the filter, so that I can reset.
10. As a project owner, I want search on name, description, phase, and technology, so that stack skills are findable by tech id.
11. As a project owner, I want hover and selection to highlight related cards and draw Bézier edges, so that depends-on versus used-by is visible.
12. As a project owner, I want orange edges for depends-on and green for used-by, so that direction matches the prototype code.
13. As a project owner, I want a rest-state edge toggle, so that I can hide idle routes.
14. As a project owner, I want an edge only when both ends are installed, so that missing deps do not invent nodes.
15. As a project owner, I want a skill sheet with description and relation chips, so that I can inspect without leaving the map.
16. As a project owner, I want version and updated only when inventory has them, so that empty metadata is not faked.
17. As a project owner, I want a missing-dep chip that does not navigate, so that broken names are still listed.
18. As a project owner, I want to rate 1–5 stars in the sheet, so that a local preference sticks.
19. As a project owner, I want that vote to survive reload in localStorage under harness_studio_votes_v1, keyed by skill path, so that duplicate names do not collide.
20. As a project owner, I want card and sheet stars to show the local vote or a dash, so that mock global averages are not shown.
21. As a project owner, I want header stats for skill count, dependency count, and local average when any vote exists (otherwise a dash), so that glanceable numbers stay honest.
22. As a project owner, I want “Top rated” to sort by local vote, unvoted last, so that sort works without a backend.
23. As a project owner, I want English chrome and map copy, so that the product language is consistent.
24. As a project owner, I want the Stitch sidebar layout (brand, host, project label, nav) on Skills, Rules, and Docs, so that switching panels does not change chrome.
25. As a project owner, I do not want a project selector, so that one server is one target.
26. As a project owner, I do not want origin or failed fetches on this map, so that pins wait for a later inspector.
27. As a developer, I want Tailwind tokens from the Stitch config shipped in Studio, so that prototype classes work.
28. As a developer, I want Space Grotesk, Geist, and Space Mono vendored, so that the map does not require Google at runtime when files are present.
29. As a developer, I want Tabler outline SVGs in the Studio tree, so that icons are local.
30. As a developer, I want the map model as pure functions, so that grouping, search, edges, and votes are tested without a browser.
31. As a developer, I want HTTP tests on the three routes, so that chrome and Skills markup stay loadable.
32. As a project owner, I want an empty harness to show empty grids and zero / dash stats, so that a missing skills tree is not an error.

## Implementation Decisions

- Public seams: (1) pure map-model functions over inventory skill objects; (2) HTTP GET of shipped Studio pages and static assets. Tests do not drive SVG layout in a browser.
- Data source is GET /api/inventory skills. No mock prd-brief graph. No disk writes.
- Bands: phases (canonical order concept, design, development, validation, content, distribution, then unknown phase ids), transversal (config, documentation, tools, core, then unknown ids that match those groups only — extras that are not stack and not transversal sit in the phases band), stack (phase equals stack, columns by technology, unknown/missing technology last).
- Sidebar filters: each canonical phase and transversal, plus stack (all stack skills) and each technology. Active filter dims non-matching columns. View all clears it. Search filters which skills appear inside columns; it does not remove columns.
- Edges: directed from a skill to each installed dependency matched by name. Missing names: no edge. Orange = outgoing depends-on from the focused skill; green = incoming used-by; idle grey when the rest-state toggle is on. Default toggle on. Focus is hover or selection.
- Sheet: name, phase (and technology when stack), description, version/updated if present, depends-on and used-by chips. Installed chips select that skill; missing chips are inert. Close and outside click dismiss. No origin, pin, or failed.
- Votes: localStorage key harness_studio_votes_v1 maps skill path to 1–5. Changing a vote overwrites. No global ratingSum. Card/sheet show local value or an em dash. Stats average is the mean of stored votes if the map is non-empty, else an em dash. Top rated sorts by local vote descending, unvoted after voted, then path.
- Chrome: Stitch sidebar shell on all three HTML routes. English labels: Harness Studio, Skills, Rules, Docs, View all, Search skills, Top rated, Routes visible / Selection only, Depends on, Used by, Idle relation. Host from location.host. Project name from /api/project. No select. Rules and Docs mains remain placeholders. Skills main is the map (search, stats, grids, SVG overlay, sheet).
- Assets shipped inside Studio: Stitch Tailwind config, Tailwind Play script, font files, Tabler SVGs. Serve MIME for svg and font files. No consumer npm install. No Material icons.
- Vanilla JS. Model module is importable from Node tests and from the page script.

## Testing Decisions

- Map model: fixture skills (phases, transversals, stack tech, unknown phase, missing dep name, votes). Assert band column ids, search hits technology, dim flags, edges omit missing names, sort order, average null vs numeric, vote key is path.
- HTTP: fetch shipped Studio `/`, `/rules.html`, `/docs.html`. Assert sidebar chrome, English nav, no project select, Skills contains map landmarks (search, grids, svg), Rules/Docs still placeholder mains. Assert svg and font static paths 200 with matching MIME when those files are shipped.
- Do not spawn a TTY. Prior art: studio serve tests and temp inventory fixtures.

## Out of Scope

- Rules inspector and docs preview interiors.
- Mutating the harness, remote ratings, multi-project select.
- Origin/failed UI.
- Pixel-perfect screenshot tests.
- Changing install CLI behavior.

## Further Notes

- Phase 04 header chrome is replaced by the Stitch sidebar; that is an intentional override so the prototype layout wins.
- Tailwind Play scans class names in the page; keep prototype utility classes in the HTML.
- Legend copy in the Stitch HTML disagreed with stroke colors; this spec follows the prototype JS (orange depends-on, green used-by).
