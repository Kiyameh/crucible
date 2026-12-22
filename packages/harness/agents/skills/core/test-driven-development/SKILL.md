---
name: test-driven-development
description: "Execute strict vertical-slice Red -> Green TDD loops at public seams, consulting testing-best-practices and optional project stores when available."
metadata:
  version: "1.1.0"
  updated: "2026-12-20"
  dependencies: "testing-best-practices, knowledge-store, context-store, specs-store"
  category: core
---

# Test-Driven Development

TDD is a disciplined **Red → Green** loop built in vertical slices. Invoke `testing-best-practices` before and during every cycle—not after.

## 1. Context & Graceful Fallbacks

Gather project context opportunistically without failing if optional stores do not exist in the repository:

- **Domain Language (`knowledge-store`):** If `knowledge-store` (or `docs/GLOSSARY.md` / `docs/adr/`) is available, read it so test names and interface vocabulary match the project's canonical terms and architectural constraints. Otherwise, infer naming conventions directly from existing code.
- **Test Stack (`context-store`):** If `context-store` (`dx/testing.md`) is available, read it for test runner commands, custom render wrappers, builders, and prior art.
- **Requirements & Seams (`specs-store`):** If `specs-store` is available and an issue or spec is referenced, read its pre-agreed seams and Acceptance Criteria. Otherwise, work directly from the user's prompt and public module boundaries.

## 2. Confirm Seams Before Writing Tests

Tests live at **public seams**, never against internal implementation details (see `testing-best-practices`).

- **Pre-agreed seams:** If seams were already agreed upon in a spec, issue, or earlier in the conversation, proceed directly without re-asking.
- **Undefined seams:** If no seams are established yet, list the proposed public seams—with a one-line note on what each catches and what it misses—and confirm them with the user before writing any test.
- **Interface shape in question:** When module boundaries, depth, or adapter interfaces are unclear, infer them from existing public APIs and from `knowledge-store` if it exists. Do not invent a parallel vocabulary.

## 3. Process Anti-Pattern: Horizontal Slicing

- **Never write all tests up front** before writing implementation. Bulk tests verify _imagined_ structure, go insensitive to real behavior, and lock you into wrong abstractions.
- **Work in vertical slices (tracer bullets):** One seam → one failing test → one minimal implementation → repeat. Let what you learn in slice 1 inform slice 2.

## 4. Rules of the Loop

1. **One slice at a time:** Pick a single behavior or Acceptance Criterion at one confirmed seam.
2. **Red before green (verified failure):** Write one failing test using an independent, known-good expected value. **Run the single test file** and verify it fails for the expected behavioral reason (not a syntax, import, or type error).
3. **Minimal green:** Write only enough production code to make that single test pass—do not anticipate future tests or add speculative features. Re-run the test to confirm green.
4. **No refactoring inside the loop:** Keep structural refactoring out of the Red → Green cycle so scope stays tight. Defer cleanup to the `code-review` stage (if available) or a dedicated pass after all slices are green.
5. **Final verification:** Once all slices pass, run the full test suite and typechecker before finishing.
