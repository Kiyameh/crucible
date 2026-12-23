Status: approved

## Problem Statement

Lazy register only runs when something calls `GET /api/memory/*`. Skills and Rules today fetch inventory only. Without a client GET, `memory/` stays empty. RULE-02 also needs a way to acknowledge stale without a `fields` editor.

This spec requires `white-room-memory-http`. It does not add a Docs memory panel or move ratings off `localStorage`.

## Solution

The Skills map and the Rules viewer each fetch their memory list when the page loads (and when the source selector refetches). They handle pending and error the same way they must treat any async metadata: a visible loading state and a visible failure, not a silent empty join.

Join key is `projectId` + `locator` (`skill.path` / `rule.path`). v1 does not render `fields`. When the joined record is `stale` and not `orphan`, the skill sheet and the rule inspector offer Acknowledge. Confirming PATCHes that id and refreshes memory.

## User Stories

1. As a project owner, I want the Skills page to GET `/api/memory/skills` on load, so that viewing the map registers skills.
2. As a project owner, I want the Rules page to GET `/api/memory/rules` on load, so that viewing rules registers them.
3. As a project owner, I want a source switch to refetch inventory and memory together, so that the join matches the active project.
4. As a project owner, I want a loading state while memory is in flight, so that a slow disk sync is not a blank join.
5. As a project owner, I want a visible error when memory GET fails, so that a 500 from corrupt JSON is not silent.
6. As a project owner, I do not want a `fields` editor, so that v1 does not invent metadata UI.
7. As a project owner, I want Acknowledge on a stale skill sheet, so that I can accept the current `SKILL.md` bytes.
8. As a project owner, I want Acknowledge on a stale rule inspector, so that rules share the same version handshake.
9. As a project owner, I want Acknowledge hidden for non-stale and orphan rows, so that the command matches the HTTP 409 rule.
10. As a project owner, I want a failed PATCH to stay visible on that sheet/inspector, so that a 409/404 is not a no-op click.
11. As a project owner, I want ratings still in `localStorage`, so that this spec does not migrate votes.
12. As a developer, I want join helpers as pure functions, so that locator matching is tested without a browser.

## Implementation Decisions

- Public seams: Skills and Rules page fetch + join helpers. Serve routes come from `white-room-memory-http`.
- Skills: after (or parallel with) inventory fetch, `GET /api/memory/skills`. Join `skill.path` to `record.locator` where `record.projectId` is the active source id from `/api/projects` (or the id returned on each DTO; DTOs are already filtered to active).
- Rules: same with `rule.path` and `/api/memory/rules`.
- Docs page does not call memory APIs.
- Loading: disable Acknowledge and show a short status in the existing chrome (header or sheet), not a new route. Error: text from the HTTP body or a fixed English `Memory failed`. Inventory still renders when memory fails; join is empty.
- Acknowledge: English label `Acknowledge`. Enabled only when the selected artifact’s record has `stale === true` and `orphan === false`. Click → `PATCH` with `{ "id" }`. Success replaces that record in client state. Pending click: one in-flight PATCH; ignore double-clicks.
- No new map columns, no orphan browser, no UUID shown as the card title (filename/path stay the labels). UUID may appear as secondary text on the sheet/inspector if useful; not required.
- Vanilla JS. No `fs` in page scripts.

## Testing Decisions

- Pure join: fixture inventory paths + DTO records. Assert match, miss, stale pass-through, ignore other locators.
- HTTP: `GET /` and `GET /rules.html` still load. Optional landmark ids for Acknowledge if present in HTML. Do not require a running memory sync in static HTML tests beyond the control existing in the sheet/inspector markup.
- Prior art: `skills-map-model.test.ts`, `rules-viewer-model.test.ts`, `serve.test.ts` HTML landmarks.

## Out of Scope

- Store envelope and install preserve. HTTP status matrix except as consumed here.
- Docs. `fields` UI. Ratings backend. Orphan list. Showing live vs registered hash as a developer dump (optional later).

## Further Notes

- First map load dirties git when new artifacts exist. That is intended lazy register.
- Inventory chrome stays usable if memory is down.

## Comments

- 2026-12-24: Captured from conceptualize. Settled: Skills and Rules GET on load; loading/error required; no `fields` chrome; Acknowledge when stale.
- 2026-12-24: Implemented Skills and Rules memory GET/join/Acknowledge. Status approved.
