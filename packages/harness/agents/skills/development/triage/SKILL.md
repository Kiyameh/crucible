---
name: triage
description: "Evaluate raw issues, bugs, or ideas; verify against the codebase; escalate large features to /to-spec; or produce agent-ready issue briefs via specs-store."
disable-model-invocation: true
metadata:
  version: "1.0.0"
  updated: "2026-12-09"
  dependencies: "specs-store, to-spec"
  category: development
---

# Triage

Evaluate incoming bugs, enhancements, or raw tickets in `docs/specs/` (or pasted directly in chat), verify them against the codebase, and route them to the right outcome: an atomic `ready-for-agent` issue, a `ready-for-human` task, `needs-info`, `wontfix`, or **escalation to `/to-spec`**.

## Reference Docs

- [references/triage-roles.md](references/triage-roles.md): Canonical categories, state roles, transitions, and escalation rules.

## Invocation Modes

Interpret the user's intent and pick the matching mode:

1. **Radar ("What needs attention?"):** Query `specs-store` and list issues grouped by:
   - `needs-triage` (awaiting evaluation)
   - `needs-info` (awaiting clarification)
   - `ready-for-agent` (queued for execution, shown for visibility)
     Display counts, location (`<feature>` or `_inbox`), and a one-line summary per item.
2. **Deep Triage ("Triage #03" / "Triage this bug/idea: ..."):** Run the full **Triage Pipeline** below.
3. **Quick State Override ("Move #03 to wontfix / ready-for-agent"):** Confirm the target state and reason, update `Status:` and `## Comments` via `specs-store`, and skip investigation/interviewing. If moving to `ready-for-agent` on an empty ticket, ask if they want an agent brief drafted first.

---

## Triage Pipeline

### 1. Gather Context & Deduplicate

- Read the full ticket (or user prompt) and any existing `## Comments` so resolved questions are never re-asked.
- Explore the codebase using the project's domain glossary and respecting existing ADRs.
- **Redundancy check:** Search for an existing implementation of the requested behavior by domain concept (not just exact wording). If it already exists, note the exact module/behavior and prepare to close as `wontfix` (already implemented).

### 2. Verify Empirically

- **For bugs:** Attempt to reproduce the issue or trace the exact root cause in code/tests. Report one of: _Confirmed_ (with behavioral path), _Not reproducible_, or _Insufficient detail_ (strong `needs-info` signal).
- **For enhancements / chores:** Check existing interfaces and seams to understand blast radius and complexity.

### 3. Recommend & Check Escalation (Checkpoint)

Present a concise diagnosis to the user and wait for direction:

- **Category:** `bug` | `enhancement` | `chore`
- **Scope check — Escalate to `/to-spec`?** If the request introduces a new domain capability, requires multiple user stories, or spans several coordinated slices, recommend **escalating to `/to-spec`** instead of forcing it into a single atomic issue.
- **Recommended State:** `ready-for-agent` | `ready-for-human` | `needs-info` | `wontfix` (with brief reasoning).

### 4. Refine (If Needed)

If the user confirms moving forward as an issue (`ready-for-agent` or `ready-for-human`) but acceptance criteria or edge cases are still ambiguous, ask **one focused round** of concrete questions to lock down behavior, interfaces, and out-of-scope boundaries.

### 5. Apply Outcome via `specs-store`

- **Escalate to `/to-spec`:**
  1. If a raw `_inbox` ticket existed, mark it `wontfix` (or remove/archive it once promoted) with a comment pointing to the new feature folder.
  2. Hand off all gathered context, verified seams, and user clarifications directly into the `/to-spec` workflow to generate `docs/specs/<feature-slug>/spec.md` and its ordered `issues/`.

- **`ready-for-agent`:**
  Write/update the issue file in `specs-store` using [references/agent-brief-template.md](references/agent-brief-template.md) below (moving it from `_inbox/` to `docs/specs/<feature-slug>/issues/` if it belongs to a known feature). Keep the brief **behavioral and durable**—describe contracts, types, and seams rather than fragile line numbers.

- **`ready-for-human`:**
  Use [references/agent-brief-template.md](references/agent-brief-template.md), adding a `**Why human:**` line explaining what blocks agent execution (UX judgment, external credentials, manual hardware testing, etc.).

- **`needs-info`:**
  Update `Status: needs-info` and append structured questions under `## Comments` (what was established vs. specific questions needed).

- **`wontfix`:**
  Update `Status: wontfix` and append a clear explanation under `## Comments` (e.g., where the feature already lives in code, or why the bug/request will not be actioned). Do **not** create separate out-of-scope registry files.
