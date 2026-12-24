Status: done
Category: enhancement
Spec: ../spec.md

## Objective

Stop exposing inventory `dependencies` and join map arrows, related paths, and sheet relation rows from the dependency envelope.

## Context & Spec Reference

- **Satisfies User Stories:** #18–#23, #27–#29, #33
- **Relevant Decisions:** no frontmatter name graph; no seed; skip edges whose `from`/`to` is missing or orphan; fetch envelope with skill memory; no editor.

## Scope & Target Modules

- `packages/white-room/tree/read-inventory.mjs`
- `packages/white-room/src/inventory/read-inventory.test.ts`
- `packages/white-room/tree/skills-map-model.mjs`
- `packages/white-room/tree/skills-map.js`
- `packages/white-room/src/studio/skills-map-model.test.ts`
- `packages/white-room/src/studio/serve.test.ts` if inventory JSON shape or page fetch is asserted
- Depends on issue 02.
- Do not add create/delete edge controls. Do not write `SKILL.md`.

## Acceptance Criteria

- [x] Inventory skill objects have no `dependencies` property; frontmatter `dependencies` does not appear on inventory.
- [x] Inventory tests no longer expect a `dependencies` array on skills.
- [x] Skills page GETs `/api/memory/dependencies` on load and source switch (with inventory and skill memory).
- [x] `dependencyEdges`, related highlighting, and sheet “Depends on” / “Used by” use joined edge ids → inventory names/paths.
- [x] Edges whose `fromId` or `toId` has no live non-orphan skill are omitted from arrows and sheet lists; the envelope row is not deleted by the client.
- [x] Dependency GET failure leaves the map visible with no arrows and visible error chrome.
- [x] No dependency editor landmarks required in HTML.
- [x] Automated tests pass.

## Implementation & Testing Notes

- Prior art: category join + `skills-map-model.test.ts` `dependencyEdges` fixtures (today they use name arrays). Pass memory records + edge DTOs into the join; drop `skill.dependencies`.
- Agnostic-discovery YAML `dependencies` remain on disk for CLI; this ticket only changes White Room inventory and map.

## Comments

- 2026-12-24: Sliced from spec. Discovery + map join; editor deferred.
- 2026-12-24: Inventory omits YAML `dependencies`; map joins envelope ids. No editor chrome.
