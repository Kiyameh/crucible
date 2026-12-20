Status: draft

## Problem Statement

The Docs route is a placeholder. A project owner cannot browse the installed docs tree: glossary terms, feature specs and their issues, context files, or ADRs.

## Solution

Replace the Docs placeholder with the Stitch docs viewer, fed by inventory plus `/api/file` bodies. Shared chrome stays. Skills and Rules are unchanged. Preview and expand render markdown from disk. No mock `SPEC-01-*`, `docs/adrs/`, owner, or invented status.

## User Stories

1. As a project owner, I want Docs to list inventory docs, so that the viewer matches disk, not the mock graphs.
2. As a project owner, I want GLOSSARY.md highlighted when it exists, so that vocabulary is the first stop.
3. As a project owner, I want glossary terms parsed from the knowledge-store format (`**Term**:` plus definition), so that I can scan language without reading the whole file.
4. As a project owner, I want the full glossary markdown when no terms parse, so that an empty or free-form file is still readable.
5. As a project owner, I want specs grouped by feature folder (`spec.md` plus `issues/*.md`), so that one feature is one entry with its tickets.
6. As a project owner, I want context markdown files grouped under context/, so that the canonical context tree is visible.
7. As a project owner, I want ADRs grouped under adr/ with titles from the first heading, so that decisions are findable by name.
8. As a project owner, I want non-markdown context files omitted from the viewer, so that SVGs are not treated as docs.
9. As a project owner, I want a sidebar of directories with counts and View all, so that I can filter by glossary / specs / context / adr.
10. As a project owner, I want search on path, slug, title, status, issue names, and glossary terms/definitions, so that I can find a file without knowing its folder.
11. As a project owner, I want directory filter to hide other groups (not dim columns), so that the list matches the prototype.
12. As a project owner, I want stats for document count and term count, so that the header is glanceable.
13. As a project owner, I want selecting a card to preview that file’s markdown, so that I stay on the page.
14. As a project owner, I want Expand to open the same markdown in a modal, so that I can read longer files.
15. As a project owner, I want status and updated only when inventory has them, so that owner and fake dates are not invented.
16. As a project owner, I want English chrome and viewer copy, so that the product language stays consistent.
17. As a project owner, I do not want a project selector, so that one server is one target.
18. As a developer, I want grouping, search, glossary parse, and stats as pure functions, so that they are tested without a browser.
19. As a developer, I want HTTP tests on `/docs.html`, so that chrome and viewer landmarks stay loadable.
20. As a project owner, I want a missing docs tree to show empty groups and zero stats, so that it is not an error.
21. As a project owner, I want issue files loadable from a feature card, so that spec.md is not the only preview for that folder.
22. As a developer, I want each spec inventory entry to list its issue paths, so that the viewer does not guess filenames.

## Implementation Decisions

- Public seams: (1) inventory spec objects include `issues: [{ path, filename }]`; (2) pure docs-view functions over inventory docs plus optional glossary markdown; (3) HTTP GET of `/docs.html`. Tests do not drive the modal in a browser.
- Data: GET `/api/inventory` `docs`, then GET `/api/file?path=` for the selected file body. No mock `DOCS_PROJECTS`. No disk writes. No ratings.
- Directory ids: `glossary`, `specs`, `context`, `adr`. Sidebar omits a directory with count 0 except glossary is omitted entirely when inventory glossary is null. View all clears the filter. Clicking the active directory again also clears it (prototype toggle).
- Specs: one list item per feature `slug`; title is the slug; path is `spec.md`; `issues` from `docs/specs/<slug>/issues/*.md` sorted by filename. `_inbox` still skipped unless it has `spec.md`.
- Context items: markdown files only (`.md`). ADR items: inventory `path` + `title`.
- Search: case-insensitive includes on path, slug, title, status, issue filenames, glossary filename, and parsed term/definition. Directory sections with no matching items are omitted. Filter does not change stats.
- Stats: `docCount` = (glossary ? 1 : 0) + spec features + context markdown files + ADRs. `termCount` = parsed terms (0 if glossary missing or unparseable).
- Glossary parse: after stripping a YAML frontmatter block if present, match `**Name**:` on its own line (definition on following lines until the next term or heading) or `**Name**: definition` on one line. Ignore `_Avoid_` lines as terms. If zero terms, preview is the raw markdown.
- Preview: escape HTML, then light markdown (headings, paragraphs, lists, bold, inline code, links). Expand copies that into a native `<dialog>`. Close and outside click dismiss.
- Metadata: show `status` and `updated` when present; never `owner`.
- Chrome: existing Stitch sidebar plus a directories rail and View all. English labels: Project docs, Directories, View all, documents, terms, Search docs, Expand, Glossary, specs/, context/, adr/, No documents match the current filters.
- Vanilla JS. Model importable from Node tests and the page script.

## Testing Decisions

- Inventory: fixture feature with `issues/01-….md`; assert `issues[].path`. Prior art: `read-inventory.test.ts`.
- Model: fixture glossary markdown (terms + unparseable), specs with issues, context md + svg, adr. Assert groups, filter, search, term count, svg omitted.
- HTTP: `/docs.html` sidebar chrome, English nav, no select, landmarks (search, glossary section, directories, preview, expand, dialog), placeholder gone.
- Do not spawn a TTY.

## Out of Scope

- Mutating docs. Ratings. Skills/Rules interiors.
- Pixel-perfect screenshot tests.
- Changing install CLI behavior.
- Rendering non-markdown binaries.

## Further Notes

- Stitch HTML is Spanish, uses `docs/adrs/` and owner/status on every card. This spec follows the canonical Crucible tree and phase-05 English chrome.
- Inventory `updated` may come from git; tests must not require a git repo in the fixture.
