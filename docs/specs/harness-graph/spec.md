Status: draft

## Problem Statement

The person working on a project cannot see, from one contract, which harness skills are installed, which are broken, and which declared dependencies are missing. The dashboard needs a single graph payload. The harness installer catalog is not that payload.

## Solution

A testable function builds the harness graph for a project root. It reads the dashboard offer catalog, the project lockfile, and each installed skill file. The result lists nodes, edges, offer, and failed installs.

## User Stories

1. As a dashboard user, I want the graph to list skills that the lockfile installed, so that the map shows what is actually in the project.
2. As a dashboard user, I want always-on skills to appear as nodes when they are installed, so that config, tools, documentation, and core are visible.
3. As a dashboard user, I want a skill marked broken when the lockfile lists it and its skill file is missing, so that I can see a damaged install.
4. As a dashboard user, I want an edge when a skill file declares a dependency, so that the map shows real invoke, follow, or load links.
5. As a dashboard user, I want a missing dependency marked as a gap, so that I can see a skill that the project does not have.
6. As a dashboard user, I want failed third-party installs listed apart from nodes, so that a failed fetch is not drawn as a skill on the map.
7. As a dashboard user, I want the full offer catalog in the graph result, so that later features can suggest or update skills without changing the contract.
8. As a dashboard user, I want a skill that lives on disk but is absent from the lockfile left out of the graph, so that stray folders do not become nodes.
9. As a dashboard user, I want a lockfile skill that is absent from the current offer catalog to remain a node, so that an older install still shows up.
10. As a dashboard developer, I want the graph built without the harness CLI package, so that the dashboard stays an independent product.

## Implementation Decisions

- Input is the dashboard offer catalog plus the project root. Output is JSON with nodes, edges, offer, and failed records.
- A destination exists when the destination directory exists and contains a skill markdown file.
- Node status is in-project when the lockfile lists the skill and the destination skill file exists. Status is broken when the lockfile lists the skill and that file does not exist.
- Edges come only from the skill file frontmatter dependency list on an in-project or broken node whose skill file can be read. A name mentioned in prose is not an edge.
- A dependency that is not installed in the project is a gap. The dependency does not need to be a catalog skill name.
- Phase and technology come from the offer catalog when the skill is listed there. Otherwise phase is inferred from the destination path. Origin comes from the lockfile.
- Always-on categories are config, tools, documentation, and core.
- The offer array is the full dashboard catalog, including skills that are not installed.
- Failed lockfile records are returned separately and are not nodes.
- The dashboard duplicates lockfile and catalog types. It does not import the harness CLI.

## Testing Decisions

- Tests call the public graph builder with a temporary project fixture and a small catalog. They assert the JSON contract, not internal helpers.
- Cases: empty lockfile, always-on only, gap, broken destination, failed third-party, stack grouped by technology, orphan folder ignored, lockfile skill missing from catalog.
- Prior art: the harness CLI tests use `node:test` and temporary directories.

## Out of Scope

- HTTP, UI, installer, notes, suggestions, skill updates.
- Rules and docs as graph nodes.
- Reading the harness CLI catalog as the runtime source of truth.

## Further Notes

- Seam: the graph builder function. Highest useful seam for this feature.
- The dashboard catalog is generated in the Crucible repo from the template skills plus third-party stubs. At runtime the graph uses the catalog shipped with the dashboard package.
