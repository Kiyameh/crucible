Status: draft

## Problem Statement

Harness Studio can serve inventory JSON and files, but the only page is a dump. A person cannot tell they are in a dashboard, which project they are looking at, or move between Skills, Rules, and Docs.

## Solution

Replace the stub page with the shared chrome from the prototype: three static HTML routes, one header, loopback host, project label, and panel nav. Main content is a placeholder until later panel phases.

## User Stories

1. As a project owner, I want a Skills page at `/`, so that opening Studio lands on the first panel.
2. As a project owner, I want a Rules page at `/rules.html`, so that I can open the rules panel without a SPA.
3. As a project owner, I want a Docs page at `/docs.html`, so that I can open the docs panel the same way.
4. As a project owner, I want every page to say Harness Studio, so that the product is named in the chrome.
5. As a project owner, I want the chrome to show the browser host and port, so that I can see the loopback URL I am on.
6. As a project owner, I want the chrome to show the project name, so that I know which tree the server is reading.
7. As a project owner, I want that name to come from package.json when it has a name, so that it matches the npm package.
8. As a project owner, I want the folder basename when there is no package name, so that a harness without package.json still has a label.
9. As a project owner, I want nav links Skills, Rules, and Docs, so that I can move between panels.
10. As a project owner, I want the current panel marked in the nav, so that I know where I am.
11. As a project owner, I want the Skills main to be a placeholder, so that this phase does not pretend to ship the map.
12. As a project owner, I want the Rules main to be a placeholder, so that this phase does not ship the inspector.
13. As a project owner, I want the Docs main to be a placeholder, so that this phase does not ship the preview.
14. As a project owner, I want a header plus sidebar and main density like the prototype, so that later panels fit the same frame.
15. As a developer, I want chrome CSS and JS shared, so that the three pages do not copy the whole header.
16. As a developer, I want the pages to live in the shipped Studio folder, so that a Studio reinstall updates them.
17. As a developer, I want `/api/project` to return the label JSON, so that the chrome does not invent a name in HTML.
18. As a developer, I want tests to fetch the three routes and the project API, so that nav and labels are checked without a TTY.
19. As a project owner, I do not want a project selector, so that one server still means one target.
20. As a project owner, I do not want ratings on these pages, so that votes stay out until a later phase.

## Implementation Decisions

- Public seams: HTTP GET of the three pages and `GET /api/project`. Tests do not execute private chrome helpers; they assert HTML and JSON.
- Routes: `/` is the Skills shell (`index.html`). Rules is `/rules.html`. Docs is `/docs.html`. There is no `skills.html` and no redirect.
- Chrome on every page: product name Harness Studio, an element for host:port filled from `window.location.host`, an element for project name filled from `/api/project`, nav links to `/`, `/rules.html`, `/docs.html` with English labels Skills, Rules, Docs. The active item is marked in the HTML (`aria-current="page"`).
- `GET /api/project` returns `{ "name": string }`. Name is `package.json` `"name"` when that file exists at the project root and the field is a non-empty string; otherwise the project root basename. Invalid package.json falls back to basename. GET only, like the other APIs.
- Shared `chrome.css` and `chrome.js` in the Studio folder. JS sets host text and fetches project name. CSS covers header, nav, sidebar plus main, dense spacing, system fonts. Not pixel-perfect panel interiors.
- Main of each page is a short placeholder naming the panel. No skill map, no rule body, no doc markdown.
- No project `<select>`. No ratings. No extra npm dependencies.
- Serve MIME for `.css` and `.js` so the chrome loads. Existing inventory and file APIs stay as they are.

## Testing Decisions

- Project API: temp project with package.json name; temp project without package.json (basename); invalid JSON falls back to basename.
- Shell: start the server with `studioRoot` pointed at the shipped Studio folder (or a copy of those files). Fetch `/`, `/rules.html`, `/docs.html`. Assert 200, Harness Studio, the three hrefs, and `aria-current` on the matching nav item. Assert placeholders, not map/inspector copy.
- Host text is filled in the browser; tests may assert the host element exists rather than executing JS.
- Do not spawn a TTY or the installer. Prior art: `cli/src/studio/serve.test.ts`.

## Out of Scope

- Skill map, rules inspector, docs preview, markdown rendering, votes.
- Multi-project selector.
- Pixel-perfect Stitch interiors.
- Changing install CLI behavior.

## Further Notes

- `/` no longer dumps inventory JSON. Inventory remains at `/api/inventory` for later panels.
- Trade-off: static HTML plus a tiny project API instead of templating pages on the server. Overwrite still ships the whole folder.
