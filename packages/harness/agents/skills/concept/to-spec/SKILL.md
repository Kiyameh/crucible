---
name: to-spec
description: "Turn the current conversation into a spec and publish it to the project spec docs: no interview, just synthesis of what you've already discussed."
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: "specs-store"
  category: concept
---

This skill executes a two-phase pipeline from the current conversation context and codebase understanding: first it synthesizes the feature `spec.md`, then it slices that spec into ordered, atomic implementation `issues`.

Do NOT interview the user; synthesize what has already been discussed and verified in the codebase.

## Phase 1: Spec Synthesis (The "What & Why")

1. **Explore & Align:** Inspect the relevant parts of the codebase if not already in context. Use the project's domain glossary vocabulary throughout, and respect existing ADRs in the touched area.
2. **Identify Test Seams:** Sketch out the seams at which external behavior will be tested. Prefer existing seams over new ones and aim for the highest-level seam possible (ideally one). Document any trade-offs or assumptions inside `## Further Notes`.
3. **Draft Spec:** Fill out `<spec-template>` completely [references/spec-template.md](references/spec-template.md). Keep it declarative—describe contracts, domain rules, and decisions, **never** concrete file paths or step-by-step tasks.
4. **Persist Spec:** Follow the `specs-store` skill conventions to write `docs/specs/<feature-slug>/spec.md` with `Status: draft`.

## Phase 2: Issue Breakdown (The "How & Execution Order")

Immediately after saving `spec.md`, slice the specification into ordered, self-contained implementation issues that an agent can execute one by one in isolated context windows.

1. **Slice Vertically & Sequentially:** Break the spec into small, vertical, testable increments (e.g., `01` schema/types & contracts, `02` core logic/API, `03` UI/integration). Order them by dependency so each issue leaves the codebase green.
2. **Map Concrete Scope:** Unlike the spec, each issue **must** name the exact target modules/files (if known in the repo), the subset of User Stories it satisfies, and concrete, verifiable Acceptance Criteria + tests.
3. **Draft Issues:** Fill out `<issue-template>` [references/issue-template.md](references/issue-template.md)for each slice.
4. **Persist Issues:** Follow the `specs-store` skill conventions to write each file at `docs/specs/<feature-slug>/issues/<NN>-<issue-slug>.md` with `Status: ready-for-agent`.
5. **Report Summary:** Output a concise summary listing the created `spec.md` path and the numbered list of generated issues.
