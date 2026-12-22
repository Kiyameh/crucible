---
name: audit-testing
description: "Audit existing or newly written tests for fragility, anti-patterns, and missing seam coverage against testing-best-practices."
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-20"
  dependencies: "testing-best-practices, context-store, specs-store, knowledge-store"
  category: validation
---

# Audit Testing

Evaluate a test suite, feature test folder, or current diff to uncover fragile implementation-coupled tests and missing behavioral coverage at public seams. Do **not** modify production code during an audit unless explicitly requested afterward.

## 1. Context & Graceful Fallbacks

- **Quality Rubric:** Invoke `testing-best-practices` as the primary evaluation standard.
- **Project Conventions (`context-store`):** If `context-store` (`dx/testing.md`) is available, read it to align with repository helpers, wrappers, and prior art. Otherwise, infer patterns from existing test files in the repo.
- **Expected Behavior (`specs-store` & `knowledge-store`):**
  - If `specs-store` is available and a spec or issue exists for the target area, load its Acceptance Criteria and seams to check for coverage gaps.
  - If `knowledge-store` is available, check that test descriptions match canonical domain terminology.
  - If neither store exists, derive expected behaviors and edge cases directly from public interfaces, types, and git diff.

## 2. Audit Workflow

### Step 1: Map Seams Under Audit

- Identify the target test files and the public modules/interfaces they exercise.
- List the public seams exposed by those modules (entry points, return shapes, error paths, side effects at system boundaries).

### Step 2: Scan for Fragility & Anti-Patterns

Inspect each test against `testing-best-practices` and flag:

- **Internal Coupling:** Mocking internal collaborators/modules, spying on private methods, or asserting exact call counts/order.
- **Side-Channel Assertions:** Reading internal state or raw DB tables directly instead of asserting through public read seams.
- **Tautological Assertions:** Expected values computed with the same logic as production code, or snapshot tests asserting unstable/opaque structures without behavioral intent.
- **Flakiness Risks:** Shared mutable state across `it`/`test` blocks, order-dependent tests, or unmocked network/clock dependencies.

### Step 3: Analyze Seam Coverage Gaps

Cross-check the tested scenarios against Acceptance Criteria (if `specs-store` exists) or public interface contracts:

- Are error paths, validation rejections, and boundary conditions tested at the seam?
- Are tests overly concentrated on trivial happy paths while critical domain rules remain untested?
- Are unit tests duplicating coverage already guaranteed by a higher-level seam test?

### Step 4: Deliver Prioritized Audit Report

Present findings grouped by severity without altering production code:

1. **High — False Confidence / Fragile Tests:** Tests that pass tautologically, mock internals, or will break on harmless refactors (include the specific test name and how to rewrite it at the seam).
2. **Medium — Missing Seam Coverage:** Uncovered Acceptance Criteria, error states, or edge cases at public boundaries (propose concrete test case titles).
3. **Low — Clarity & Naming:** Vague test titles describing _HOW_ instead of _WHAT_, or deviations from domain glossary terms.

Ask the user if they want you to apply the recommended test improvements using `test-driven-development`.
