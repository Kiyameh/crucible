---
name: retro
description: "Conduct a coding session retrospective to uncover friction, missing guardrails, and documentation gaps across rules, context-store, knowledge-store, and skills. Use when closing a feature or the user asks for a retrospective."
metadata:
  version: "1.0.1"
  updated: "2026-12-20"
  dependencies: "write-for-agents, context-store, knowledge-store"
---

# Session Retrospective

Analyze a completed coding session to improve the **agent's environment and harness**—never just the code of that single task. Present prioritized improvement candidates and apply only what the user approves.

## 1. Gather Session & Harness Context

1. Call the Skill tool with `write-for-agents` for the writing style guide.

2. Read the primary sources for the session the user specifies. This may mean searching through session logs on this machine. If the user doesn't specify a session, default to the current one.

3. **Inspect Active Harness (Graceful Fallbacks):** Check which layers exist in the repository without failing if any are absent:
   - **Always-on Steering:** `AGENTS.md`, `CLAUDE.md`, or global/project `.mdc` rules.
   - **Project Context (`context-store`):** Existing category docs (e.g., `dx/`, architecture overviews, tooling guides).
   - **Domain Model (`knowledge-store`):** `docs/GLOSSARY.md` and `docs/adr/`.
   - **Skills & References:** `.cursor/skills/` (or equivalent) and their `references/*.md` files.
   - **Automated Guardrails:** `package.json` scripts (`lint`, `typecheck`, `test`), linter configs, pre-commit hooks, and CI workflows.

---

## 2. Diagnostic Categories

Evaluate the session across these seven lenses and extract concrete improvement candidates:

### 1. Automated Guardrails (Mechanical Violations)

- Did the agent make a mistake that a deterministic check could have caught (banned API, wrong import shape, naming pattern, file placement, missing type check)?
- Check existing scripts/CI first: an existing check that is unwired or bypassed is a high-priority finding. A repo with zero automated guardrails is itself a finding.
- **Golden Rule:** Classify every violation first. If it is **mechanical**, build or wire a deterministic check (ESLint rule, TS compiler flag, pre-commit hook, CI step). **Never** add prose rules to compensate for a missing linter check.

### 2. Rules & Steering Hygiene (`rules` / `AGENTS.md`)

- **Judgment calls only:** Reserve `rules` for cross-file consistency, architectural taste, or domain conventions that no static check can enforce.
- **Bloat & No-ops:** Flag oversized always-on files (`AGENTS.md`, global `.mdc` rules) or dead instructions that failed to change agent behavior. Move heavy explanations out of always-on rules into lazy-loaded `references/` or `context-store`.

### 3. Navigation & Project Context (`context-store`)

- Did the agent waste turns hunting for files, commands, wrappers, or hidden module dependencies?
- Propose adding a concise navigation pointer, command recipe, or architectural note to the appropriate `context-store` category (or creating a lightweight doc if `context-store` is not used in this repo).

### 4. Domain & Architectural Drift (`knowledge-store`)

- Were domain terms used inconsistently, or did a non-obvious architectural trade-off emerge during implementation?
- Propose upserting canonical terms in `docs/GLOSSARY.md` or recording an ADR in `docs/adr/` via `knowledge-store`.

### 5. Skills & References (`.cursor/skills/` & `references/`)

- Did an existing skill (`to-spec`, `triage`, `implement`, `test-driven-development`, `audit-testing`) have an ambiguous instruction, missing edge case, or contradictory step?
- Propose surgical edits to the relevant `SKILL.md` or `references/*.md`.

### 6. Tool & Token Economy

- Did the agent run expensive searches, redundant file reads, or token-heavy CLI/MCP commands that could be streamlined with a better script, flag, or documented recipe?

### 7. Information Access

- Was the agent flying blind because it lacked access to runtime signals (dev server logs, test output formatting, schema definitions, readonly API/DB inspection)?

---

## 3. Architectural Principles for Recommendations

- **Respect Context Pressure Asymmetry:**
  - The **implementation agent** operates under maximum context pressure (exploration + coding + debugging). Keep always-on steering (`AGENTS.md` / global rules) ultra-lean—mostly navigation pointers.
  - The **review / audit stage** (`code-review`, `audit-testing`) operates on a bounded diff with low context pressure. Place style enforcement, thorough checklists, and deeper reference docs there.
- **One Source of Truth:** Never duplicate the same rule across `AGENTS.md`, `rules`, and `SKILL.md`. Put it in its canonical home and point to it.

---

## 4. Present Findings & Apply Approved Changes

1. **Report by Severity:** Present candidates ordered by impact (**High** = prevents recurring bugs/wasted turns; **Medium** = sharpens clarity or saves tokens; **Low** = minor polish). For each candidate, specify:
   - **What happened** (concrete evidence from the session)
   - **Target home** (`linter/CI` | `rules` | `context-store` | `knowledge-store` | `skill/reference`)
   - **Proposed change** (exact diff or concise summary)
2. **Wait for Approval:** Ask the user which candidates they want to apply.
3. **Execute:** Apply only the approved changes using the target store's conventions (and `write-for-agents` style rules if available).
