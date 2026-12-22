# Triage Roles & State Machine

Every issue tracked in `specs-store` carries **one category** and **one state**.

## Categories

- `bug`: Something is broken or deviates from expected behavior.
- `enhancement`: New capability, improvement, or UX/developer experience upgrade.
- `chore`: Refactoring, dependency update, tooling, or technical debt with no user-facing behavior change.

## States

- `needs-triage`: Raw incoming item; not yet evaluated or verified.
- `needs-info`: Blocked waiting on clarification or reproduction steps before it can be specified.
- `ready-for-agent`: Fully specified with verifiable acceptance criteria and clear seams; ready for an autonomous coding session.
- `ready-for-human`: Specified, but requires human execution (subjective design, external access/secrets, manual testing).
- `wontfix`: Closed without implementation (duplicate, already implemented, or declined).
- `done`: Implemented and verified.

## Allowed Transitions

```text
needs-triage ──► needs-info ──► needs-triage
      │
      ├──► ready-for-agent ──► done
      ├──► ready-for-human ──► done
      ├──► wontfix
      └──► [Escalate to /to-spec] ──► creates feature spec.md + atomic issues/
```

## When to Escalate to `/to-spec` vs. Keep as Single Issue

| Keep as Single Issue (`ready-for-agent`)                                     | Escalate to `/to-spec`                                                |
| :--------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| Completable and testable in one focused agent session / single PR.           | Requires multiple sequential slices (e.g., schema + backend + UI).    |
| Modifies existing behavior or fixes a localized bug.                         | Introduces a new domain concept, data model, or multi-step user flow. |
| Doesn't require a permanent living `spec.md` to document new business rules. | Needs a durable `spec.md` as source of truth for future work.         |
