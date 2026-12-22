---
name: implement
description: "Implement a piece of work based on a spec or set of issues"
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: "specs-store, test-driven-development, code-review"
  category: development
---

Implement the work described by the user in the spec or issues.

If the user passes a issue or spec reference, fetch it from the `specs-store` and state its title before starting. If the reference is ambiguous, ask.

Call the Skill tool with `test-driven-development` where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Then call the Skill tool with `code-review` to review the work.

Once done, ask user for human review.
