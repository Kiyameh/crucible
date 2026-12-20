Status: draft

## Problem Statement

The project owner still cannot see the harness as a map. JSON on a local port is not enough to orient on phases, always-on skills, gaps, and broken installs.

## Solution

A single static page loads the graph and draws a schematic map: phase columns, an always-on rail, stack grouped by technology, and a detail sheet when a node is selected.

## User Stories

1. As a project owner, I want phase columns in wizard order, so that the map matches how skills were chosen.
2. As a project owner, I want always-on skills in a separate rail, so that they are not mixed into the optional flow.
3. As a project owner, I want stack skills grouped by technology, so that React and CSS do not collapse into one pile.
4. As a project owner, I want empty optional phases hidden, so that unused content does not take a column.
5. As a project owner, I want gaps and broken skills labeled in text, so that status is not color alone.
6. As a project owner, I want to open a detail sheet from a node, so that I can read description, origin, destination, pin, dependencies, and gaps.
7. As a keyboard user, I want to select a node with the keyboard and close the sheet with Escape, so that the map is usable without a mouse.
8. As a project owner, I want edges to always-on skills shown only for the selected node, so that the map is not a nest of arrows.
9. As a project owner, I want a project with only always-on skills to still render, so that a minimal harness is visible.
10. As a project owner, I want failed installs and uninstalled offer skills left off the map, so that v1 stays an orientation view of what is in the project.

## Implementation Decisions

- The page is HTML, CSS, and JavaScript with no UI framework.
- Data comes from the graph endpoint.
- Columns follow concept, design, development, stack, content, validation, distribution.
- Always-on rail uses config, tools, documentation, and core.
- Nodes are buttons. The sheet is a dialog with a labelled close control.
- Focus is visible. The page language is Spanish.
- Uninstalled offer skills are not drawn.

## Testing Decisions

- Automated tests cover any pure layout helpers if they exist. The page itself is verified in the browser: load, click, keyboard, Escape, always-on only fixture.
- Prior art: accessibility checklist for keyboard, focus, contrast, and labels.

## Out of Scope

- Skill launcher, editor, notes, suggestions, updates.
- Drawing uninstalled offer skills.
- Rules and docs on the map.

## Further Notes

- Seam: the rendered page against a live graph endpoint. Browser verification is required for this feature.
